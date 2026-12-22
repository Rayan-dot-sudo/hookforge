import { hmacBase64, safeCompare } from '../core/crypto.js';

export function signShopify({ rawBody, secret }) {
  const payload = Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(String(rawBody ?? ''), 'utf8');
  return {
    'x-shopify-hmac-sha256': hmacBase64('sha256', secret, payload),
  };
}

export function verifyShopify({ headers = {}, rawBody, secret }) {
  const sig = headers['x-shopify-hmac-sha256'] ?? headers['X-Shopify-Hmac-Sha256'];
  if (!sig) {
    return { valid: false, provider: 'shopify', reason: 'Missing X-Shopify-Hmac-Sha256 header' };
  }
  if (!secret) {
    return { valid: false, provider: 'shopify', reason: 'Missing Shopify webhook secret' };
  }

  const payload = Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(String(rawBody ?? ''), 'utf8');
  const expected = hmacBase64('sha256', secret, payload);
  const valid = safeCompare(expected, String(sig));
  return {
    valid,
    provider: 'shopify',
    algorithm: 'hmac-sha256-base64',
    reason: valid ? 'Shopify signature verified' : 'Signature digest mismatch',
  };
}
