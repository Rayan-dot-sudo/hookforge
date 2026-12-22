import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHookForgeServer } from '../src/server/index.js';
import { createLogger } from '../src/core/logger.js';

test('capture server ingests webhooks, serves API, dashboard, and diff endpoint', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hookforge-srv-'));
  const app = createHookForgeServer({
    port: 0,
    storePath: path.join(tmpDir, 'events.jsonl'),
    logger: createLogger({ level: 'silent' }),
  });

  const info = await app.listen();
  try {
    const healthRes = await fetch(`${info.url}/api/health`);
    assert.equal(healthRes.status, 200);
    const health = await healthRes.json();
    assert.equal(health.ok, true);

    const dashRes = await fetch(`${info.url}/`);
    assert.equal(dashRes.status, 200);
    assert.match(await dashRes.text(), /HookForge Live Inspector/);

    const wh1Res = await fetch(`${info.url}/hooks/stripe`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'stripe-signature': 't=1700000000,v1=abc',
      },
      body: JSON.stringify({ id: 'evt_1', amount: 100 }),
    });
    assert.equal(wh1Res.status, 202);
    const wh1 = await wh1Res.json();
    assert.equal(wh1.provider, 'stripe');

    const wh2Res = await fetch(`${info.url}/hooks/stripe`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'stripe-signature': 't=1700000001,v1=def' },
      body: JSON.stringify({ id: 'evt_1', amount: '100', extra: true }),
    });
    const wh2 = await wh2Res.json();

    const listRes = await fetch(`${info.url}/api/events?provider=stripe`);
    const list = await listRes.json();
    assert.equal(list.total, 2);

    const diffRes = await fetch(`${info.url}/api/diff`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ beforeId: wh1.id, afterId: wh2.id }),
    });
    const diffData = await diffRes.json();
    assert.equal(diffData.drift.breaking, true);
  } finally {
    await app.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
