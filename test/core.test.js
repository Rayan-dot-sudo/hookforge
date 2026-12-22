import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadConfig, DEFAULT_CONFIG } from '../src/core/config.js';
import { generateEventId, hmacHex, safeCompare, sha256Hex } from '../src/core/crypto.js';
import { redactHeaders, redactObject, maskValue } from '../src/core/redact.js';
import { EventStore } from '../src/core/store.js';

test('loadConfig merges overrides and env variables safely', () => {
  const cfg = loadConfig(
    { port: 5050 },
    { HOOKFORGE_HOST: '0.0.0.0', HOOKFORGE_REDACT: 'false', HOOKFORGE_MAX_EVENTS: '120' },
  );
  assert.equal(cfg.port, 5050);
  assert.equal(cfg.host, '0.0.0.0');
  assert.equal(cfg.redactSecrets, false);
  assert.equal(cfg.maxEvents, 120);
  assert.equal(cfg.toleranceSeconds, DEFAULT_CONFIG.toleranceSeconds);
});

test('crypto helpers generate unique IDs and verify timing-safe equality', () => {
  const id1 = generateEventId('wh');
  const id2 = generateEventId('wh');
  assert.ok(id1.startsWith('wh_'));
  assert.notEqual(id1, id2);

  const mac = hmacHex('sha256', 'topsecret', 'hello');
  assert.equal(mac.length, 64);
  assert.equal(safeCompare(mac, mac), true);
  assert.equal(safeCompare(mac, `${mac}0`), false);
  assert.equal(safeCompare('abcd', 'abce'), false);
  assert.equal(sha256Hex('abc').length, 64);
});

test('redact helpers mask sensitive headers and nested object fields', () => {
  assert.equal(maskValue('sk_live_1234567890'), 'sk_l***90');
  const headers = redactHeaders({
    authorization: 'Bearer supersecret123',
    'x-api-key': 'abcd1234efgh',
    'content-type': 'application/json',
  });
  assert.ok(headers.authorization.startsWith('[REDACTED:'));
  assert.ok(headers['x-api-key'].startsWith('[REDACTED:'));
  assert.equal(headers['content-type'], 'application/json');

  const obj = redactObject({
    event: 'payment.succeeded',
    nested: { apiKey: 'mysecretkey999', publicId: 'pub_1' },
  });
  assert.equal(obj.event, 'payment.succeeded');
  assert.ok(obj.nested.apiKey.startsWith('[REDACTED:'));
  assert.equal(obj.nested.publicId, 'pub_1');
});

test('EventStore appends, queries, replays, and prunes JSONL records', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hookforge-store-'));
  const storePath = path.join(tmpDir, 'events.jsonl');
  const store = new EventStore(storePath);

  const oldTs = new Date(Date.now() - 20 * 86_400_000).toISOString();
  const e1 = store.append({ provider: 'github', path: '/hooks/gh', rawBody: '{"a":1}', receivedAt: oldTs });
  const e2 = store.append({ provider: 'stripe', path: '/hooks/stripe', rawBody: '{"amount":500}' });
  const e3 = store.append({ provider: 'whatsapp', path: '/hooks/wa', rawBody: '{"msg":"salam"}' });

  assert.equal(store.count(), 3);
  assert.equal(store.getById(e2.id)?.provider, 'stripe');

  const filtered = store.query({ provider: 'stripe' });
  assert.equal(filtered.total, 1);
  assert.equal(filtered.items[0].id, e2.id);

  const updated = store.recordReplay(e3.id, { target: 'http://localhost:3000', status: 200 });
  assert.equal(updated.replays.length, 1);

  const pruned = store.prune({ maxAgeDays: 14, maxEvents: 10 });
  assert.equal(pruned.removed, 1);
  assert.equal(store.getById(e1.id), null);

  fs.rmSync(tmpDir, { recursive: true, force: true });
});
