import { PayloadTooLargeError } from './errors.js';

export function normalizeHeaders(headers = {}) {
  const normalized = {};
  for (const [key, value] of Object.entries(headers)) {
    const lower = key.toLowerCase();
    normalized[lower] = Array.isArray(value) ? value.join(', ') : String(value ?? '');
  }
  return normalized;
}

export async function readRawBody(req, maxBytes = 5 * 1024 * 1024) {
  const chunks = [];
  let total = 0;

  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > maxBytes) {
      throw new PayloadTooLargeError(
        `Request body exceeds maximum allowed size of ${maxBytes} bytes`,
        { maxBytes, receivedBytes: total },
      );
    }
    chunks.push(buf);
  }

  return Buffer.concat(chunks);
}

export function tryParseJson(rawBody) {
  const text = Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : String(rawBody ?? '');
  if (!text.trim()) return { ok: false, value: null, text };
  try {
    return { ok: true, value: JSON.parse(text), text };
  } catch {
    return { ok: false, value: null, text };
  }
}

export function sendJson(res, statusCode, payload, extraHeaders = {}) {
  const body = JSON.stringify(payload, null, 2);
  res.writeHead(statusCode, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(body),
    ...extraHeaders,
  });
  res.end(body);
}
