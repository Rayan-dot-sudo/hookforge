export function computeBackoffMs(attempt, { baseMs = 250, maxMs = 10_000, jitter = true } = {}) {
  const exp = Math.min(maxMs, baseMs * 2 ** Math.max(0, attempt - 1));
  if (!jitter) return exp;
  const factor = 0.75 + Math.random() * 0.5;
  return Math.round(exp * factor);
}

export function shouldRetryStatus(status) {
  if (status === 0) return true; // network error
  if (status === 408 || status === 429) return true;
  return status >= 500 && status <= 599;
}

export async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function withRetries(fn, {
  retries = 3,
  baseMs = 250,
  maxMs = 10_000,
  jitter = true,
  shouldRetry = shouldRetryStatus,
  sleepImpl = sleep,
} = {}) {
  const attempts = [];
  for (let attempt = 1; attempt <= retries + 1; attempt += 1) {
    const result = await fn(attempt);
    attempts.push({ attempt, status: result.status, latencyMs: result.latencyMs, error: result.error });
    const retryable = attempt <= retries && shouldRetry(result.status);
    if (!retryable) {
      return { final: result, attempts, retried: attempt > 1 };
    }
    const delayMs = computeBackoffMs(attempt, { baseMs, maxMs, jitter });
    attempts[attempts.length - 1].delayMs = delayMs;
    await sleepImpl(delayMs);
  }
  return { final: null, attempts, retried: attempts.length > 1 };
}
