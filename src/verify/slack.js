import { hmacHex, safeCompare } from '../core/crypto.js';

export function signSlack({ rawBody, secret, timestamp = Math.floor(Date.now() / 1000) }) {
  const bodyStr = Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : String(rawBody ?? '');
  const basestring = `v0:${timestamp}:${bodyStr}`;
  return {
    'x-slack-request-timestamp': String(timestamp),
    'x-slack-signature': `v0=${hmacHex('sha256', secret, basestring)}`,
  };
}

export function verifySlack({
  headers = {},
  rawBody,
  secret,
  toleranceSeconds = 300,
  nowSeconds = Math.floor(Date.now() / 1000),
}) {
  const sig = headers['x-slack-signature'] ?? headers['X-Slack-Signature'];
  const ts = headers['x-slack-request-timestamp'] ?? headers['X-Slack-Request-Timestamp'];
  if (!sig || !ts) {
    return {
      valid: false,
      provider: 'slack',
      reason: 'Missing X-Slack-Signature or X-Slack-Request-Timestamp header',
    };
  }
  if (!secret) {
    return { valid: false, provider: 'slack', reason: 'Missing Slack signing secret' };
  }

  const tsNum = Number.parseInt(String(ts), 10);
  if (!Number.isFinite(tsNum)) {
    return { valid: false, provider: 'slack', reason: 'Invalid Slack timestamp' };
  }

  const ageSeconds = Math.abs(nowSeconds - tsNum);
  if (toleranceSeconds > 0 && ageSeconds > toleranceSeconds) {
    return {
      valid: false,
      provider: 'slack',
      reason: `Timestamp outside replay window (${ageSeconds}s > ${toleranceSeconds}s)`,
      timestamp: tsNum,
      ageSeconds,
    };
  }

  const bodyStr = Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : String(rawBody ?? '');
  const basestring = `v0:${ts}:${bodyStr}`;
  const expected = `v0=${hmacHex('sha256', secret, basestring)}`;
  const valid = safeCompare(expected, String(sig));
  return {
    valid,
    provider: 'slack',
    algorithm: 'hmac-sha256',
    timestamp: tsNum,
    ageSeconds,
    reason: valid ? 'Slack signature verified' : 'Signature digest mismatch',
  };
}
