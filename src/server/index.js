import http from 'node:http';
import { loadConfig } from '../core/config.js';
import { createLogger } from '../core/logger.js';
import { EventStore } from '../core/store.js';
import { normalizeHeaders, readRawBody, sendJson } from '../core/http.js';
import { detectProvider } from '../verify/index.js';
import { SseHub } from './sse.js';
import { handleApiRequest } from './api.js';
import { renderDashboardHtml } from './dashboard.js';

export function createHookForgeServer(options = {}) {
  const config = loadConfig(options);
  const logger = options.logger ?? createLogger({ level: config.logLevel, json: config.jsonLogs });
  const store = options.store ?? new EventStore(config.storePath);
  const sse = new SseHub();

  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? '/', `http://${req.headers.host ?? '127.0.0.1'}`);

      if (url.pathname === '/' && req.method === 'GET') {
        const html = renderDashboardHtml();
        res.writeHead(200, {
          'content-type': 'text/html; charset=utf-8',
          'content-length': Buffer.byteLength(html),
        });
        res.end(html);
        return;
      }

      if (url.pathname.startsWith('/api/')) {
        await handleApiRequest(req, res, url, { store, sse, config });
        return;
      }

      // Capture any incoming webhook request on /hooks/* or any non-API path
      const rawBodyBuf = await readRawBody(req, config.maxBodyBytes);
      const headers = normalizeHeaders(req.headers);
      const rawBody = rawBodyBuf.toString('utf8');
      const provider = detectProvider(headers, rawBody);
      const query = Object.fromEntries(url.searchParams.entries());

      const event = store.append({
        method: req.method,
        path: url.pathname,
        query,
        headers,
        rawBody,
        provider,
        sourceIp: req.socket.remoteAddress ?? '127.0.0.1',
      });

      sse.broadcast('webhook', event);
      logger.info(`Captured ${event.method} ${event.path}`, {
        id: event.id,
        provider: event.provider,
        bytes: event.bodySize,
      });

      sendJson(res, 202, {
        accepted: true,
        id: event.id,
        provider: event.provider,
        receivedAt: event.receivedAt,
      });
    } catch (err) {
      const status = err?.code === 'PAYLOAD_TOO_LARGE' ? 413 : 500;
      logger.error('Request handling error', { message: err?.message ?? String(err) });
      sendJson(res, status, { error: err?.message ?? 'Internal server error' });
    }
  });

  return {
    server,
    config,
    store,
    sse,
    listen() {
      return new Promise((resolve) => {
        server.listen(config.port, config.host, () => {
          const addr = server.address();
          resolve({
            host: addr.address,
            port: addr.port,
            url: `http://${addr.address}:${addr.port}`,
          });
        });
      });
    },
    close() {
      sse.closeAll();
      return new Promise((resolve) => server.close(resolve));
    },
  };
}
