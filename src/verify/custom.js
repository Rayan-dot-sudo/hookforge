import { hmacBase64, hmacHex, safeCompare } from '../core/crypto.js';

export function signCustomHmac({
  rawBody,
  secret,
  header = 'x-webhook-signature',
  algorithm = 'sha256',
  encoding = 'hex',
  prefix = 'sha256=',
}) {
  const payload = Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(String(rawBody ?? ''), 'utf8');
  const digest =
    encoding === 'base64' ? hmacBase64(algorithm, secret, payload) : hmacHex(algorithm, secret, payload);
  return { [header.toLowerCase()]: `${prefix}${digest}` };
}

export function verifyCustomHmac({
  headers = {},
  rawBody,
  secret,
  header = 'x-webhook-signature',
  algorithm = 'sha256',
  encoding = 'hex',
  prefix = '',
}) {
  const targetKey = header.toLowerCase();
  const entry = Object.entries(headers).find(([k]) => k.toLowerCase() === targetKey);
  if (!entry) {
    return { valid: false, provider: 'custom', reason: `Missing ${header} header` };
  }
  if (!secret) {
    return { valid: false, provider: 'custom', reason: 'Missing signing secret' };
  }

  const received = String(entry[1] ?? '');
  const payload = Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(String(rawBody ?? ''), 'utf8');
  const digest =
    encoding === 'base64' ? hmacBase64(algorithm, secret, payload) : hmacHex(algorithm, secret, payload);
  const expected = `${prefix}${digest}`;
  const valid = safeCompare(expected, received);
  return {
    valid,
    provider: 'custom',
    algorithm: `hmac-${algorithm}-${encoding}`,
    reason: valid ? 'Custom HMAC signature verified' : 'Signature digest mismatch',
  };
}
