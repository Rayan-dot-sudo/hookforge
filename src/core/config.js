import path from 'node:path';

export const DEFAULT_CONFIG = Object.freeze({
  host: '127.0.0.1',
  port: 4040,
  storePath: path.join(process.cwd(), '.hookforge', 'events.jsonl'),
  maxBodyBytes: 5 * 1024 * 1024, // 5 MB
  maxEvents: 5000,
  maxAgeDays: 14,
  toleranceSeconds: 300,
  defaultTimeoutMs: 10_000,
  defaultRetries: 3,
  defaultBackoffMs: 250,
  redactSecrets: true,
  logLevel: 'info',
  jsonLogs: false,
});

function parseIntOrFallback(value, fallback) {
  if (value === undefined || value === null || value === '') return fallback;
  const parsed = Number.parseInt(String(value), 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

function parseBool(value, fallback) {
  if (value === undefined || value === null || value === '') return fallback;
  const normalized = String(value).trim().toLowerCase();
  if (['1', 'true', 'yes', 'on'].includes(normalized)) return true;
  if (['0', 'false', 'no', 'off'].includes(normalized)) return false;
  return fallback;
}

export function loadConfig(overrides = {}, env = process.env) {
  return {
    host: overrides.host ?? env.HOOKFORGE_HOST ?? DEFAULT_CONFIG.host,
    port: parseIntOrFallback(overrides.port ?? env.HOOKFORGE_PORT, DEFAULT_CONFIG.port),
    storePath: overrides.storePath ?? env.HOOKFORGE_STORE ?? DEFAULT_CONFIG.storePath,
    maxBodyBytes: parseIntOrFallback(
      overrides.maxBodyBytes ?? env.HOOKFORGE_MAX_BODY_BYTES,
      DEFAULT_CONFIG.maxBodyBytes,
    ),
    maxEvents: parseIntOrFallback(
      overrides.maxEvents ?? env.HOOKFORGE_MAX_EVENTS,
      DEFAULT_CONFIG.maxEvents,
    ),
    maxAgeDays: parseIntOrFallback(
      overrides.maxAgeDays ?? env.HOOKFORGE_MAX_AGE_DAYS,
      DEFAULT_CONFIG.maxAgeDays,
    ),
    toleranceSeconds: parseIntOrFallback(
      overrides.toleranceSeconds ?? env.HOOKFORGE_TOLERANCE_SECONDS,
      DEFAULT_CONFIG.toleranceSeconds,
    ),
    defaultTimeoutMs: parseIntOrFallback(
      overrides.defaultTimeoutMs ?? env.HOOKFORGE_TIMEOUT_MS,
      DEFAULT_CONFIG.defaultTimeoutMs,
    ),
    defaultRetries: parseIntOrFallback(
      overrides.defaultRetries ?? env.HOOKFORGE_RETRIES,
      DEFAULT_CONFIG.defaultRetries,
    ),
    defaultBackoffMs: parseIntOrFallback(
      overrides.defaultBackoffMs ?? env.HOOKFORGE_BACKOFF_MS,
      DEFAULT_CONFIG.defaultBackoffMs,
    ),
    redactSecrets: parseBool(
      overrides.redactSecrets ?? env.HOOKFORGE_REDACT,
      DEFAULT_CONFIG.redactSecrets,
    ),
    logLevel: overrides.logLevel ?? env.HOOKFORGE_LOG_LEVEL ?? DEFAULT_CONFIG.logLevel,
    jsonLogs: parseBool(
      overrides.jsonLogs ?? env.HOOKFORGE_JSON_LOGS,
      DEFAULT_CONFIG.jsonLogs,
    ),
  };
}
