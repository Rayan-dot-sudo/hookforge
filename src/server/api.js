import { readRawBody, sendJson, tryParseJson } from '../core/http.js';
import { diffPayloads, summarizeDiff } from '../diff/index.js';
import { detectSchemaDrift } from '../diff/drift.js';
import { replayEvent } from '../replay/index.js';
import { toCurl } from '../export/curl.js';

export async function handleApiRequest(req, res, url, { store, sse, config }) {
  const pathname = url.pathname;

  if (pathname === '/api/health' && req.method === 'GET') {
    return sendJson(res, 200, {
      ok: true,
      service: 'hookforge',
      events: store.count(),
      sseClients: sse.size,
      uptimeSeconds: Math.round(process.uptime()),
    });
  }

  if (pathname === '/api/stats' && req.method === 'GET') {
    const all = store.readAll();
    const byProvider = {};
    for (const e of all) {
      byProvider[e.provider] = (byProvider[e.provider] ?? 0) + 1;
    }
    return sendJson(res, 200, {
      totalEvents: all.length,
      byProvider,
      sseClients: sse.size,
    });
  }

  if (pathname === '/api/stream' && req.method === 'GET') {
    return sse.subscribe(req, res);
  }

  if (pathname === '/api/events' && req.method === 'GET') {
    const result = store.query({
      provider: url.searchParams.get('provider') ?? undefined,
      method: url.searchParams.get('method') ?? undefined,
      pathPrefix: url.searchParams.get('path') ?? undefined,
      search: url.searchParams.get('q') ?? undefined,
      limit: Number.parseInt(url.searchParams.get('limit') ?? '50', 10) || 50,
      offset: Number.parseInt(url.searchParams.get('offset') ?? '0', 10) || 0,
    });
    return sendJson(res, 200, result);
  }

  const eventMatch = pathname.match(/^\/api\/events\/([^/]+)$/);
  if (eventMatch && req.method === 'GET') {
    const evt = store.getById(eventMatch[1]);
    if (!evt) return sendJson(res, 404, { error: 'Event not found' });
    return sendJson(res, 200, evt);
  }

  const curlMatch = pathname.match(/^\/api\/events\/([^/]+)\/curl$/);
  if (curlMatch && req.method === 'GET') {
    const evt = store.getById(curlMatch[1]);
    if (!evt) return sendJson(res, 404, { error: 'Event not found' });
    return sendJson(res, 200, {
      id: evt.id,
      curl: toCurl(evt, { targetUrl: url.searchParams.get('targetUrl') ?? undefined }),
    });
  }

  const replayMatch = pathname.match(/^\/api\/events\/([^/]+)\/replay$/);
  if (replayMatch && req.method === 'POST') {
    const evt = store.getById(replayMatch[1]);
    if (!evt) return sendJson(res, 404, { error: 'Event not found' });

    const bodyBuf = await readRawBody(req, config.maxBodyBytes);
    const parsed = tryParseJson(bodyBuf);
    if (!parsed.ok || !parsed.value?.targetUrl) {
      return sendJson(res, 400, { error: 'Missing required JSON field: targetUrl' });
    }

    const result = await replayEvent(evt, {
      targetUrl: parsed.value.targetUrl,
      secret: parsed.value.secret,
      retries: parsed.value.retries ?? config.defaultRetries,
      backoffMs: parsed.value.backoffMs ?? config.defaultBackoffMs,
      timeoutMs: parsed.value.timeoutMs ?? config.defaultTimeoutMs,
    });
    store.recordReplay(evt.id, result);
    return sendJson(res, 200, result);
  }

  if (pathname === '/api/diff' && req.method === 'POST') {
    const bodyBuf = await readRawBody(req, config.maxBodyBytes);
    const parsed = tryParseJson(bodyBuf);
    if (!parsed.ok || !parsed.value?.beforeId || !parsed.value?.afterId) {
      return sendJson(res, 400, { error: 'Expected JSON body with beforeId and afterId' });
    }
    const beforeEvt = store.getById(parsed.value.beforeId);
    const afterEvt = store.getById(parsed.value.afterId);
    if (!beforeEvt || !afterEvt) {
      return sendJson(res, 404, { error: 'One or both events not found' });
    }
    const a = tryParseJson(beforeEvt.rawBody);
    const b = tryParseJson(afterEvt.rawBody);
    if (!a.ok || !b.ok) {
      return sendJson(res, 400, { error: 'Both events must contain valid JSON payloads' });
    }
    const changes = diffPayloads(a.value, b.value);
    return sendJson(res, 200, {
      summary: summarizeDiff(changes),
      changes,
      drift: detectSchemaDrift(a.value, b.value),
    });
  }

  return sendJson(res, 404, { error: 'API route not found' });
}
