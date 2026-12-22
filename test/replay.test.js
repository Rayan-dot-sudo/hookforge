import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { replayEvent } from '../src/replay/index.js';
import { computeBackoffMs, shouldRetryStatus } from '../src/replay/retry.js';
import { runIdempotencyStress } from '../src/replay/stress.js';
import { mutateForChaos, runChaosScenario } from '../src/replay/chaos.js';
import { verifyWebhook } from '../src/verify/index.js';

function startEchoServer(handler) {
  return new Promise((resolve) => {
    const server = http.createServer(handler);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({
        url: `http://127.0.0.1:${addr.port}/webhook`,
        close: () => new Promise((r) => server.close(r)),
      });
    });
  });
}

test('computeBackoffMs scales exponentially and respects maxMs', () => {
  assert.equal(computeBackoffMs(1, { baseMs: 100, jitter: false }), 100);
  assert.equal(computeBackoffMs(2, { baseMs: 100, jitter: false }), 200);
  assert.equal(computeBackoffMs(10, { baseMs: 100, maxMs: 1000, jitter: false }), 1000);
  assert.equal(shouldRetryStatus(503), true);
  assert.equal(shouldRetryStatus(429), true);
  assert.equal(shouldRetryStatus(400), false);
});

test('replayEvent re-signs payloads and retries transient 503 responses', async () => {
  let hits = 0;
  let lastVerified = false;
  const secret = 'wh_replay_secret';

  const srv = await startEchoServer((req, res) => {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      hits += 1;
      lastVerified = verifyWebhook('github', {
        headers: req.headers,
        rawBody: body,
        secret,
      }).valid;
      if (hits === 1) {
        res.writeHead(503);
        res.end('temporary outage');
        return;
      }
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end('{"received":true}');
    });
  });

  try {
    const out = await replayEvent(
      { id: 'evt_1', provider: 'github', rawBody: '{"ok":true}', headers: { 'content-type': 'application/json' } },
      { targetUrl: srv.url, secret, retries: 2, backoffMs: 5, sleepImpl: async () => {} },
    );
    assert.equal(hits, 2);
    assert.equal(out.retried, true);
    assert.equal(out.resigned, true);
    assert.equal(out.final.status, 200);
    assert.equal(lastVerified, true);
  } finally {
    await srv.close();
  }
});

test('runIdempotencyStress reports concurrency stats and idempotency signal', async () => {
  const srv = await startEchoServer((req, res) => {
    req.resume();
    req.on('end', () => {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end('{"status":"ok"}');
    });
  });

  try {
    const report = await runIdempotencyStress(
      { id: 'evt_idem', rawBody: '{"id":1}', headers: { 'content-type': 'application/json' } },
      { targetUrl: srv.url, count: 6, concurrency: 3 },
    );
    assert.equal(report.okCount, 6);
    assert.equal(report.idempotentLikely, true);
    assert.ok(report.latencyMs.p95 >= report.latencyMs.p50);
  } finally {
    await srv.close();
  }
});

test('chaos simulator mutates payloads and grades rejection behavior', async () => {
  const mutated = mutateForChaos(
    { rawBody: '{"ok":true}', headers: { 'x-hub-signature-256': 'sha256=real' } },
    'tampered_signature',
  );
  assert.notEqual(mutated[0].headers['x-hub-signature-256'], 'sha256=real');

  const srv = await startEchoServer((req, res) => {
    req.resume();
    req.on('end', () => {
      res.writeHead(401);
      res.end('invalid signature');
    });
  });

  try {
    const result = await runChaosScenario(
      { rawBody: '{"ok":true}', headers: { 'x-hub-signature-256': 'sha256=real' } },
      { targetUrl: srv.url, mode: 'tampered_signature' },
    );
    assert.ok(result.verdict.startsWith('PASS'));
  } finally {
    await srv.close();
  }
});
