import { signWebhook } from '../verify/index.js';
import { forwardOnce, sanitizeForwardHeaders } from './forwarder.js';
import { withRetries } from './retry.js';

export async function replayEvent(event, options = {}) {
  const {
    targetUrl,
    headerOverrides = {},
    secret,
    provider,
    retries = 3,
    backoffMs = 250,
    timeoutMs = 10_000,
    jitter = true,
    fetchImpl = fetch,
    sleepImpl,
  } = options;

  let headers = sanitizeForwardHeaders(event.headers, {
    'x-hookforge-replay': 'true',
    'x-hookforge-event-id': event.id ?? 'manual',
    ...headerOverrides,
  });

  const signProvider = (provider ?? event.provider ?? '').toLowerCase();
  if (secret && signProvider && signProvider !== 'unknown') {
    const sigHeaders = signWebhook(signProvider, {
      rawBody: event.rawBody ?? '',
      secret,
      url: targetUrl,
    });
    headers = { ...headers, ...sigHeaders };
  }

  const outcome = await withRetries(
    () =>
      forwardOnce({
        url: targetUrl,
        method: event.method ?? 'POST',
        headers,
        rawBody: event.rawBody ?? '',
        timeoutMs,
        fetchImpl,
      }),
    { retries, baseMs: backoffMs, jitter, sleepImpl },
  );

  return {
    eventId: event.id ?? null,
    targetUrl,
    replayedAt: new Date().toISOString(),
    resigned: Boolean(secret && signProvider && signProvider !== 'unknown'),
    ...outcome,
  };
}
