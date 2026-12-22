import { hmacBase64, safeCompare } from '../core/crypto.js';

function buildTwilioString(url, params = {}) {
  const keys = Object.keys(params).sort();
  let result = String(url ?? '');
  for (const key of keys) {
    result += `${key}${params[key]}`;
  }
  return result;
}

export function signTwilio({ url, params = {}, secret }) {
  const data = buildTwilioString(url, params);
  return {
    'x-twilio-signature': hmacBase64('sha1', secret, data),
  };
}

export function verifyTwilio({ headers = {}, url, params = {}, secret }) {
  const sig = headers['x-twilio-signature'] ?? headers['X-Twilio-Signature'];
  if (!sig) {
    return { valid: false, provider: 'twilio', reason: 'Missing X-Twilio-Signature header' };
  }
  if (!secret) {
    return { valid: false, provider: 'twilio', reason: 'Missing Twilio auth token' };
  }
  if (!url) {
    return { valid: false, provider: 'twilio', reason: 'Missing request URL required by Twilio signing' };
  }

  const data = buildTwilioString(url, params);
  const expected = hmacBase64('sha1', secret, data);
  const valid = safeCompare(expected, String(sig));
  return {
    valid,
    provider: 'twilio',
    algorithm: 'hmac-sha1-base64',
    reason: valid ? 'Twilio signature verified' : 'Signature digest mismatch',
  };
}
