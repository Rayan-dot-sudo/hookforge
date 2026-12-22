import { hmacHex, safeCompare } from '../core/crypto.js';

export function signWhatsApp({ rawBody, secret }) {
  const payload = Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(String(rawBody ?? ''), 'utf8');
  return {
    'x-hub-signature-256': `sha256=${hmacHex('sha256', secret, payload)}`,
  };
}

export function verifyWhatsApp({ headers = {}, rawBody, secret }) {
  const sig = headers['x-hub-signature-256'] ?? headers['X-Hub-Signature-256'];
  if (!sig) {
    return { valid: false, provider: 'whatsapp', reason: 'Missing X-Hub-Signature-256 header' };
  }
  if (!secret) {
    return { valid: false, provider: 'whatsapp', reason: 'Missing Meta app secret' };
  }
  if (!String(sig).startsWith('sha256=')) {
    return {
      valid: false,
      provider: 'whatsapp',
      reason: 'Invalid signature prefix (expected sha256=)',
    };
  }

  const payload = Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(String(rawBody ?? ''), 'utf8');
  const expected = `sha256=${hmacHex('sha256', secret, payload)}`;
  const valid = safeCompare(expected, String(sig));
  return {
    valid,
    provider: 'whatsapp',
    algorithm: 'hmac-sha256',
    reason: valid ? 'Meta/WhatsApp signature verified' : 'Signature digest mismatch',
  };
}
