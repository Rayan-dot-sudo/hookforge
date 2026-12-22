import crypto from 'node:crypto';

export function generateEventId(prefix = 'evt') {
  const ts = Date.now().toString(36);
  const rand = crypto.randomBytes(6).toString('hex');
  return `${prefix}_${ts}_${rand}`;
}

export function hmacHex(algorithm, secret, payload) {
  return crypto
    .createHmac(algorithm, secret)
    .update(payload)
    .digest('hex');
}

export function hmacBase64(algorithm, secret, payload) {
  return crypto
    .createHmac(algorithm, secret)
    .update(payload)
    .digest('base64');
}

export function safeCompare(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) {
    // Keep comparison work balanced without leaking exact length mismatch early
    crypto.timingSafeEqual(bufA, bufA);
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

export function sha256Hex(payload) {
  return crypto.createHash('sha256').update(payload).digest('hex');
}
