const SENSITIVE_HEADER_PATTERNS = [
  /^authorization$/i,
  /^proxy-authorization$/i,
  /^cookie$/i,
  /^set-cookie$/i,
  /^x-api-key$/i,
  /^x-auth-token$/i,
  /^x-secret/i,
  /^api[-_]?key$/i,
  /^x-hookforge-secret$/i,
];

const SENSITIVE_KEY_PATTERNS = [
  /password/i,
  /secret/i,
  /token/i,
  /api[-_]?key/i,
  /authorization/i,
  /private[-_]?key/i,
  /client[-_]?secret/i,
  /credit[-_]?card/i,
  /card[-_]?number/i,
  /cvv/i,
];

export function maskValue(value, keepStart = 4, keepEnd = 2) {
  const str = String(value ?? '');
  if (!str) return '';
  if (str.length <= keepStart + keepEnd) return '*'.repeat(Math.max(4, str.length));
  return `${str.slice(0, keepStart)}***${str.slice(-keepEnd)}`;
}

export function redactHeaders(headers = {}, { maskSignatures = false } = {}) {
  const result = {};
  for (const [key, value] of Object.entries(headers)) {
    const isSensitive = SENSITIVE_HEADER_PATTERNS.some((re) => re.test(key));
    const isSig = maskSignatures && /signature|hmac/i.test(key);
    result[key] = isSensitive || isSig ? `[REDACTED:${maskValue(value)}]` : value;
  }
  return result;
}

export function redactObject(value, seen = new WeakSet()) {
  if (value === null || typeof value !== 'object') return value;
  if (seen.has(value)) return '[Circular]';
  seen.add(value);

  if (Array.isArray(value)) {
    return value.map((item) => redactObject(item, seen));
  }

  const out = {};
  for (const [key, val] of Object.entries(value)) {
    if (SENSITIVE_KEY_PATTERNS.some((re) => re.test(key)) && typeof val === 'string') {
      out[key] = `[REDACTED:${maskValue(val)}]`;
    } else {
      out[key] = redactObject(val, seen);
    }
  }
  return out;
}
