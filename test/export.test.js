import test from 'node:test';
import assert from 'node:assert/strict';
import { toCurl } from '../src/export/curl.js';
import { toFetchSnippet, toPythonRequests } from '../src/export/snippets.js';
import { toMarkdownReport } from '../src/export/markdown.js';

const sampleEvent = {
  id: 'evt_export_1',
  provider: 'stripe',
  receivedAt: '2026-12-22T14:00:00.000Z',
  method: 'POST',
  path: '/hooks/stripe',
  bodySize: 38,
  bodyHash: 'abc123',
  headers: {
    'content-type': 'application/json',
    authorization: 'Bearer sk_live_supersecret',
  },
  rawBody: '{"id":"evt_1","note":"it\'s working"}',
};

test('toCurl escapes single quotes safely and supports redaction', () => {
  const cmd = toCurl(sampleEvent, { targetUrl: 'http://localhost:3000/wh', redact: true });
  assert.match(cmd, /curl -X POST 'http:\/\/localhost:3000\/wh'/);
  assert.match(cmd, /'\\''/);
  assert.match(cmd, /REDACTED/);
});

test('toFetchSnippet and toPythonRequests produce valid snippets', () => {
  const js = toFetchSnippet(sampleEvent, { targetUrl: 'http://localhost:3000/wh' });
  assert.match(js, /await fetch\("http:\/\/localhost:3000\/wh"/);
  assert.match(js, /method: "POST"/);

  const py = toPythonRequests(sampleEvent, { targetUrl: 'http://localhost:3000/wh' });
  assert.match(py, /import requests/);
  assert.match(py, /requests\.post\(/);
});

test('toMarkdownReport renders redacted incident report', () => {
  const md = toMarkdownReport(sampleEvent, { redact: true });
  assert.match(md, /# Webhook Incident Report: `evt_export_1`/);
  assert.match(md, /\[REDACTED:/);
  assert.match(md, /```json/);
});
