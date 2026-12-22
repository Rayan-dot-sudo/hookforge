import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectProvider,
  signWebhook,
  verifyWebhook,
} from '../src/verify/index.js';

test('auto-detects providers from headers and body', () => {
  assert.equal(detectProvider({ 'x-github-event': 'push' }), 'github');
  assert.equal(detectProvider({ 'stripe-signature': 't=1,v1=abc' }), 'stripe');
  assert.equal(detectProvider({ 'x-shopify-hmac-sha256': 'abc' }), 'shopify');
  assert.equal(detectProvider({ 'x-slack-signature': 'v0=abc' }), 'slack');
  assert.equal(detectProvider({ 'x-twilio-signature': 'abc' }), 'twilio');
  assert.equal(
    detectProvider(
      { 'x-hub-signature-256': 'sha256=abc' },
      '{"object":"whatsapp_business_account"}',
    ),
    'whatsapp',
  );
});

test('verifies and rejects GitHub signatures', () => {
  const rawBody = JSON.stringify({ action: 'opened' });
  const secret = 'gh_secret_123';
  const headers = signWebhook('github', { rawBody, secret });

  assert.equal(verifyWebhook('github', { headers, rawBody, secret }).valid, true);
  assert.equal(verifyWebhook('github', { headers, rawBody: rawBody + ' ', secret }).valid, false);
  assert.equal(verifyWebhook('github', { headers, rawBody, secret: 'wrong' }).valid, false);
});

test('verifies Stripe signatures and enforces timestamp tolerance', () => {
  const rawBody = JSON.stringify({ id: 'evt_1', type: 'payment_intent.succeeded' });
  const secret = 'whsec_test_123';
  const now = 1_700_000_000;
  const headers = signWebhook('stripe', { rawBody, secret, timestamp: now - 30 });

  assert.equal(
    verifyWebhook('stripe', { headers, rawBody, secret, nowSeconds: now, toleranceSeconds: 300 }).valid,
    true,
  );
  const expired = verifyWebhook('stripe', {
    headers,
    rawBody,
    secret,
    nowSeconds: now + 1000,
    toleranceSeconds: 300,
  });
  assert.equal(expired.valid, false);
  assert.match(expired.reason, /tolerance/i);
});

test('verifies Meta/WhatsApp signatures', () => {
  const rawBody = JSON.stringify({ object: 'whatsapp_business_account', entry: [] });
  const secret = 'meta_app_secret';
  const headers = signWebhook('whatsapp', { rawBody, secret });

  assert.equal(verifyWebhook('whatsapp', { headers, rawBody, secret }).valid, true);
  assert.equal(verifyWebhook('meta', { headers, rawBody, secret }).valid, true);
  assert.equal(verifyWebhook('whatsapp', { headers: {}, rawBody, secret }).valid, false);
});

test('verifies Shopify base64 HMAC signatures', () => {
  const rawBody = JSON.stringify({ order_id: 9912 });
  const secret = 'shopify_secret';
  const headers = signWebhook('shopify', { rawBody, secret });

  assert.equal(verifyWebhook('shopify', { headers, rawBody, secret }).valid, true);
  assert.equal(verifyWebhook('shopify', { headers, rawBody, secret: 'bad' }).valid, false);
});

test('verifies Slack v0 signatures with replay window', () => {
  const rawBody = 'token=xy&team_id=T1';
  const secret = 'slack_signing_secret';
  const now = 1_700_000_000;
  const headers = signWebhook('slack', { rawBody, secret, timestamp: now - 10 });

  assert.equal(
    verifyWebhook('slack', { headers, rawBody, secret, nowSeconds: now }).valid,
    true,
  );
  assert.equal(
    verifyWebhook('slack', { headers, rawBody, secret, nowSeconds: now + 900 }).valid,
    false,
  );
});

test('verifies Twilio HMAC-SHA1 request signatures', () => {
  const url = 'https://example.com/webhooks/twilio';
  const params = { From: '+1234567890', Body: 'Hello from HookForge' };
  const secret = 'twilio_auth_token';
  const headers = signWebhook('twilio', { url, params, secret });

  assert.equal(verifyWebhook('twilio', { headers, url, params, secret }).valid, true);
  assert.equal(
    verifyWebhook('twilio', { headers, url, params: { ...params, Body: 'Tampered' }, secret }).valid,
    false,
  );
});

test('verifies custom configurable HMAC signatures', () => {
  const rawBody = JSON.stringify({ ok: true });
  const secret = 'custom_secret';
  const headers = signWebhook('custom', {
    rawBody,
    secret,
    header: 'x-devzk-sig',
    algorithm: 'sha512',
    encoding: 'base64',
    prefix: 'v2=',
  });

  assert.equal(
    verifyWebhook('custom', {
      headers,
      rawBody,
      secret,
      header: 'x-devzk-sig',
      algorithm: 'sha512',
      encoding: 'base64',
      prefix: 'v2=',
    }).valid,
    true,
  );
});
