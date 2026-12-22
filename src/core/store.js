import fs from 'node:fs';
import path from 'node:path';
import { generateEventId, sha256Hex } from './crypto.js';

export class EventStore {
  constructor(filePath) {
    this.filePath = filePath;
    this.dir = path.dirname(filePath);
  }

  ensureReady() {
    if (!fs.existsSync(this.dir)) {
      fs.mkdirSync(this.dir, { recursive: true });
    }
    if (!fs.existsSync(this.filePath)) {
      fs.writeFileSync(this.filePath, '', 'utf8');
    }
  }

  append(input) {
    this.ensureReady();
    const rawBody = typeof input.rawBody === 'string'
      ? input.rawBody
      : Buffer.isBuffer(input.rawBody)
        ? input.rawBody.toString('utf8')
        : '';

    const event = {
      id: input.id ?? generateEventId('evt'),
      receivedAt: input.receivedAt ?? new Date().toISOString(),
      method: (input.method ?? 'POST').toUpperCase(),
      path: input.path ?? '/',
      query: input.query ?? {},
      headers: input.headers ?? {},
      rawBody,
      bodySize: Buffer.byteLength(rawBody, 'utf8'),
      bodyHash: sha256Hex(rawBody),
      provider: input.provider ?? 'unknown',
      sourceIp: input.sourceIp ?? '127.0.0.1',
      status: input.status ?? 'captured',
      verification: input.verification ?? null,
      replays: input.replays ?? [],
    };

    fs.appendFileSync(this.filePath, `${JSON.stringify(event)}\n`, 'utf8');
    return event;
  }

  readAll() {
    if (!fs.existsSync(this.filePath)) return [];
    const content = fs.readFileSync(this.filePath, 'utf8');
    if (!content.trim()) return [];
    const events = [];
    for (const line of content.split(/\r?\n/)) {
      if (!line.trim()) continue;
      try {
        events.push(JSON.parse(line));
      } catch {
        // Skip corrupted lines rather than breaking history inspection
      }
    }
    return events;
  }

  getById(id) {
    return this.readAll().find((evt) => evt.id === id) ?? null;
  }

  writeAll(events) {
    this.ensureReady();
    const data = events.map((e) => JSON.stringify(e)).join('\n');
    fs.writeFileSync(this.filePath, data ? `${data}\n` : '', 'utf8');
  }

  recordReplay(id, replayEntry) {
    const events = this.readAll();
    const idx = events.findIndex((evt) => evt.id === id);
    if (idx === -1) return null;
    events[idx].replays = [...(events[idx].replays ?? []), replayEntry];
    this.writeAll(events);
    return events[idx];
  }

  count() {
    return this.readAll().length;
  }
}
