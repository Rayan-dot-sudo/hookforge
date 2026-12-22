import { redactHeaders } from '../core/redact.js';

function cleanHeaders(headers = {}, redact = false) {
  const source = redact ? redactHeaders(headers) : headers;
  const out = {};
  for (const [k, v] of Object.entries(source)) {
    const lower = k.toLowerCase();
    if (lower === 'host' || lower === 'content-length') continue;
    out[k] = v;
  }
  return out;
}

export function toFetchSnippet(event, { targetUrl, redact = false } = {}) {
  const url = targetUrl ?? `http://127.0.0.1:4040${event.path ?? '/'}`;
  const method = (event.method ?? 'POST').toUpperCase();
  const headers = cleanHeaders(event.headers, redact);
  const bodyLine =
    event.rawBody && !['GET', 'HEAD'].includes(method)
      ? `,\n  body: ${JSON.stringify(event.rawBody)}`
      : '';

  return [
    `const response = await fetch(${JSON.stringify(url)}, {`,
    `  method: ${JSON.stringify(method)},`,
    `  headers: ${JSON.stringify(headers, null, 2).replace(/\n/g, '\n  ')}${bodyLine}`,
    `});`,
    `console.log(response.status, await response.text());`,
  ].join('\n');
}

export function toPythonRequests(event, { targetUrl, redact = false } = {}) {
  const url = targetUrl ?? `http://127.0.0.1:4040${event.path ?? '/'}`;
  const method = (event.method ?? 'POST').toLowerCase();
  const headers = cleanHeaders(event.headers, redact);
  const lines = [
    'import requests',
    '',
    `url = ${JSON.stringify(url)}`,
    `headers = ${JSON.stringify(headers, null, 2)}`,
  ];

  if (event.rawBody && !['get', 'head'].includes(method)) {
    lines.push(`payload = ${JSON.stringify(event.rawBody)}`);
    lines.push(`response = requests.${method}(url, headers=headers, data=payload, timeout=10)`);
  } else {
    lines.push(`response = requests.${method}(url, headers=headers, timeout=10)`);
  }
  lines.push('print(response.status_code, response.text)');
  return lines.join('\n');
}
