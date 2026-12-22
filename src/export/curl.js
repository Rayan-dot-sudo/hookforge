import { redactHeaders } from '../core/redact.js';

function shellEscapeSingle(value) {
  return `'${String(value ?? '').replace(/'/g, `'\\''`)}'`;
}

export function toCurl(event, { targetUrl, redact = false } = {}) {
  const url = targetUrl ?? `http://127.0.0.1:4040${event.path ?? '/'}`;
  const method = (event.method ?? 'POST').toUpperCase();
  const rawHeaders = redact ? redactHeaders(event.headers ?? {}) : (event.headers ?? {});
  const parts = [`curl -X ${method} ${shellEscapeSingle(url)}`];

  for (const [k, v] of Object.entries(rawHeaders)) {
    const lower = k.toLowerCase();
    if (lower === 'host' || lower === 'content-length') continue;
    parts.push(`  -H ${shellEscapeSingle(`${k}: ${v}`)}`);
  }

  if (event.rawBody && !['GET', 'HEAD'].includes(method)) {
    parts.push(`  -d ${shellEscapeSingle(event.rawBody)}`);
  }

  return parts.join(' \\\n');
}
