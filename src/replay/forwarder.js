import { TimeoutError } from '../core/errors.js';

const HOP_BY_HOP_HEADERS = new Set([
  'host',
  'content-length',
  'connection',
  'keep-alive',
  'transfer-encoding',
  'upgrade',
]);

export function sanitizeForwardHeaders(headers = {}, overrides = {}) {
  const out = {};
  for (const [k, v] of Object.entries(headers)) {
    const lower = k.toLowerCase();
    if (HOP_BY_HOP_HEADERS.has(lower)) continue;
    out[lower] = String(v ?? '');
  }
  for (const [k, v] of Object.entries(overrides)) {
    out[k.toLowerCase()] = String(v ?? '');
  }
  return out;
}

export async function forwardOnce({
  url,
  method = 'POST',
  headers = {},
  rawBody = '',
  timeoutMs = 10_000,
  fetchImpl = fetch,
}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const start = performance.now();

  try {
    const sendBody = !['GET', 'HEAD'].includes(method.toUpperCase());
    const response = await fetchImpl(url, {
      method: method.toUpperCase(),
      headers: sanitizeForwardHeaders(headers),
      body: sendBody ? rawBody : undefined,
      signal: controller.signal,
    });
    const text = await response.text();
    const latencyMs = Number((performance.now() - start).toFixed(2));
    return {
      ok: response.ok,
      status: response.status,
      statusText: response.statusText,
      latencyMs,
      bodyPreview: text.slice(0, 500),
      responseHeaders: Object.fromEntries(response.headers.entries()),
      error: null,
    };
  } catch (err) {
    const latencyMs = Number((performance.now() - start).toFixed(2));
    if (err?.name === 'AbortError') {
      throw new TimeoutError(`Request to ${url} timed out after ${timeoutMs}ms`, {
        url,
        timeoutMs,
        latencyMs,
      });
    }
    return {
      ok: false,
      status: 0,
      statusText: 'NETWORK_ERROR',
      latencyMs,
      bodyPreview: '',
      responseHeaders: {},
      error: err?.message ?? String(err),
    };
  } finally {
    clearTimeout(timer);
  }
}
