import { forwardOnce } from './forwarder.js';

export function percentile(sortedValues, p) {
  if (!sortedValues.length) return 0;
  const idx = Math.ceil((p / 100) * sortedValues.length) - 1;
  return sortedValues[Math.max(0, Math.min(sortedValues.length - 1, idx))];
}

export async function runIdempotencyStress(event, {
  targetUrl,
  count = 10,
  concurrency = 5,
  timeoutMs = 10_000,
  headerOverrides = {},
  fetchImpl = fetch,
} = {}) {
  const results = [];
  let cursor = 0;

  async function worker() {
    while (cursor < count) {
      const idx = cursor;
      cursor += 1;
      const res = await forwardOnce({
        url: targetUrl,
        method: event.method ?? 'POST',
        headers: {
          ...(event.headers ?? {}),
          'x-hookforge-stress-index': String(idx),
          'x-hookforge-event-id': event.id ?? 'stress',
          ...headerOverrides,
        },
        rawBody: event.rawBody ?? '',
        timeoutMs,
        fetchImpl,
      });
      results.push({ index: idx, ...res });
    }
  }

  const workers = Array.from({ length: Math.min(concurrency, count) }, () => worker());
  await Promise.all(workers);

  const latencies = results.map((r) => r.latencyMs).sort((a, b) => a - b);
  const statusCounts = {};
  const uniqueBodies = new Set();

  for (const r of results) {
    statusCounts[r.status] = (statusCounts[r.status] ?? 0) + 1;
    uniqueBodies.add(r.bodyPreview);
  }

  const okCount = results.filter((r) => r.ok).length;
  const idempotentLikely = Object.keys(statusCounts).length === 1 && uniqueBodies.size === 1;

  return {
    targetUrl,
    totalSent: count,
    concurrency: Math.min(concurrency, count),
    okCount,
    errorCount: count - okCount,
    statusCounts,
    uniqueResponseBodies: uniqueBodies.size,
    idempotentLikely,
    latencyMs: {
      min: latencies[0] ?? 0,
      p50: percentile(latencies, 50),
      p95: percentile(latencies, 95),
      p99: percentile(latencies, 99),
      max: latencies[latencies.length - 1] ?? 0,
    },
  };
}
