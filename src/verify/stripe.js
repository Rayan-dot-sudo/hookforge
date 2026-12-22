import { hmacHex, safeCompare } from '../core/crypto.js';

export function parseStripeSignature(header) {
  const parts = String(header ?? '').split(',');
  let timestamp = null;
  const signatures = [];
  for (const part of parts) {
    const [k, v] = part.trim().split('=');
    if (!k || !v) continue;
    if (k === 't') timestamp = v;
    if (k === 'v1') signatures.push(v);
  }
  return { timestamp, signatures };
}

export function signStripe({ rawBody, secret, timestamp = Math.floor(Date.now() / 1000) }) {
  const bodyStr = Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : String(rawBody ?? '');
  const signedPayload = `${timestamp}.${bodyStr}`;
  const sig = hmacHex('sha256', secret, signedPayload);
  return {
    'stripe-signature': `t=${timestamp},v1=${sig}`,
  };
}

export function verifyStripe({
  headers = {},
  rawBody,
  secret,
  toleranceSeconds = 300,
  nowSeconds = Math.floor(Date.now() / 1000),
}) {
  const header = headers['stripe-signature'] ?? headers['Stripe-Signature'];
  if (!header) {
    return { valid: false, provider: 'stripe', reason: 'Missing Stripe-Signature header' };
  }
  if (!secret) {
    return { valid: false, provider: 'stripe', reason: 'Missing signing secret' };
  }

  const { timestamp, signatures } = parseStripeSignature(header);
  if (!timestamp || signatures.length === 0) {
    return { valid: false, provider: 'stripe', reason: 'Malformed Stripe-Signature header' };
  }

  const tsNum = Number.parseInt(timestamp, 10);
  if (!Number.isFinite(tsNum)) {
    return { valid: false, provider: 'stripe', reason: 'Invalid timestamp in Stripe-Signature' };
  }

  const ageSeconds = Math.abs(nowSeconds - tsNum);
  if (toleranceSeconds > 0 && ageSeconds > toleranceSeconds) {
    return {
      valid: false,
      provider: 'stripe',
      reason: `Timestamp outside tolerance window (${ageSeconds}s > ${toleranceSeconds}s)`,
      timestamp: tsNum,
      ageSeconds,
    };
  }

  const bodyStr = Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : String(rawBody ?? '');
  const expected = hmacHex('sha256', secret, `${timestamp}.${bodyStr}`);
  const valid = signatures.some((sig) => safeCompare(expected, sig));

  return {
    valid,
    provider: 'stripe',
    algorithm: 'hmac-sha256',
    timestamp: tsNum,
    ageSeconds,
    reason: valid ? 'Signature verified' : 'No matching v1 signature digest',
  };
}
