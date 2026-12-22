import { forwardOnce } from './forwarder.js';

export const CHAOS_MODES = Object.freeze([
  'duplicate_burst',
  'tampered_signature',
  'expired_timestamp',
  'malformed_json',
  'missing_headers',
]);

export function mutateForChaos(event, mode) {
  const clone = {
    ...event,
    headers: { ...(event.headers ?? {}) },
    rawBody: event.rawBody ?? '',
  };

  switch (mode) {
    case 'tampered_signature':
      if (clone.headers['x-hub-signature-256']) {
        clone.headers['x-hub-signature-256'] = 'sha256=' + '0'.repeat(64);
      } else if (clone.headers['stripe-signature']) {
        clone.headers['stripe-signature'] = 't=1700000000,v1=' + '0'.repeat(64);
      } else if (clone.headers['x-slack-signature']) {
        clone.headers['x-slack-signature'] = 'v0=' + '0'.repeat(64);
      } else {
        clone.headers['x-webhook-signature'] = 'invalid-tampered-sig';
      }
      return [clone];

    case 'expired_timestamp': {
      const oldTs = Math.floor(Date.now() / 1000) - 3600 * 24;
      clone.headers['stripe-signature'] = `t=${oldTs},v1=${'a'.repeat(64)}`;
      clone.headers['x-slack-request-timestamp'] = String(oldTs);
      return [clone];
    }

    case 'malformed_json':
      clone.headers['content-type'] = 'application/json';
      clone.rawBody = '{"event":"broken_payload", "incomplete": [1, 2';
      return [clone];

    case 'missing_headers':
      delete clone.headers['x-hub-signature-256'];
      delete clone.headers['stripe-signature'];
      delete clone.headers['x-shopify-hmac-sha256'];
      delete clone.headers['x-slack-signature'];
      delete clone.headers['x-twilio-signature'];
      delete clone.headers['x-github-event'];
      return [clone];

    case 'duplicate_burst':
      return [clone, { ...clone }, { ...clone }];

    default:
      throw new Error(`Unknown chaos mode "${mode}". Available: ${CHAOS_MODES.join(', ')}`);
  }
}

export async function runChaosScenario(event, {
  targetUrl,
  mode = 'tampered_signature',
  timeoutMs = 10_000,
  fetchImpl = fetch,
} = {}) {
  const mutatedEvents = mutateForChaos(event, mode);
  const deliveries = [];

  for (const item of mutatedEvents) {
    const res = await forwardOnce({
      url: targetUrl,
      method: item.method ?? 'POST',
      headers: { ...item.headers, 'x-hookforge-chaos': mode },
      rawBody: item.rawBody,
      timeoutMs,
      fetchImpl,
    });
    deliveries.push(res);
  }

  const securityExpectedReject = ['tampered_signature', 'expired_timestamp', 'malformed_json', 'missing_headers'].includes(mode);
  const rejectedAll = deliveries.every((d) => d.status >= 400 && d.status < 500);

  return {
    mode,
    targetUrl,
    deliveryCount: deliveries.length,
    deliveries,
    verdict: securityExpectedReject
      ? rejectedAll
        ? 'PASS (handler properly rejected malformed/unsigned request)'
        : 'WARN (handler accepted request it should consider rejecting with 4xx)'
      : 'INFO (duplicate burst delivered)',
  };
}
