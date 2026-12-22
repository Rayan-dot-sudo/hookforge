import test from 'node:test';
import assert from 'node:assert/strict';
import { diffPayloads, summarizeDiff } from '../src/diff/index.js';
import { inferSchema } from '../src/diff/schema.js';
import { detectSchemaDrift } from '../src/diff/drift.js';
import { getSampleFixture } from '../src/fixtures/index.js';

test('diffPayloads detects added, removed, changed, and type_changed fields', () => {
  const before = { id: 1, name: 'HookForge', count: 5, removed: true };
  const after = { id: 1, name: 'HookForge v2', count: '5', added: 'yes' };
  const changes = diffPayloads(before, after);
  const summary = summarizeDiff(changes);

  assert.equal(summary.identical, false);
  assert.equal(summary.added, 1);
  assert.equal(summary.removed, 1);
  assert.equal(summary.changed, 1);
  assert.equal(summary.type_changed, 1);
});

test('inferSchema infers nested object and array types', () => {
  const schema = inferSchema({
    id: 42,
    price: 19.99,
    tags: ['webhook', 'cli'],
    meta: { verified: true },
  });
  assert.equal(schema.type, 'object');
  assert.equal(schema.properties.id.type, 'integer');
  assert.equal(schema.properties.price.type, 'number');
  assert.equal(schema.properties.tags.type, 'array');
  assert.equal(schema.properties.tags.items.type, 'string');
  assert.equal(schema.properties.meta.properties.verified.type, 'boolean');
});

test('detectSchemaDrift classifies breaking vs additive vs clean changes', () => {
  const baseline = { orderId: 100, total: 50, currency: 'USD' };
  assert.equal(detectSchemaDrift(baseline, { ...baseline }).status, 'clean');

  const additive = detectSchemaDrift(baseline, { ...baseline, note: 'priority' });
  assert.equal(additive.status, 'additive');
  assert.equal(additive.breaking, false);

  const breaking = detectSchemaDrift(baseline, { orderId: '100', total: 50 });
  assert.equal(breaking.status, 'breaking');
  assert.equal(breaking.breaking, true);
  assert.equal(breaking.summary.breakingCount, 2);
});

test('getSampleFixture returns valid JSON payloads for built-in providers', () => {
  for (const name of ['github', 'stripe', 'whatsapp', 'slack']) {
    const f = getSampleFixture(name);
    assert.equal(f.provider, name);
    assert.deepEqual(JSON.parse(f.rawBody), f.body);
  }
});
