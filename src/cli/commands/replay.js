import fs from 'node:fs';
import path from 'node:path';
import { NotFoundError, UsageError } from '../../core/errors.js';
import { replayEvent } from '../../replay/index.js';
import { runIdempotencyStress } from '../../replay/stress.js';
import { runChaosScenario, CHAOS_MODES } from '../../replay/chaos.js';
import { toCurl } from '../../export/curl.js';
import { toFetchSnippet, toPythonRequests } from '../../export/snippets.js';
import { toMarkdownReport } from '../../export/markdown.js';
import { getSampleFixture } from '../../fixtures/index.js';

export async function cmdReplay({ store, args, flags, config }) {
  const id = args[0];
  const targetUrl = flags.target ? String(flags.target) : null;
  if (!id || !targetUrl) throw new UsageError('Usage: hookforge replay <eventId> --target <url>');
  const evt = store.getById(id);
  if (!evt) throw new NotFoundError(`Event not found: ${id}`);

  const result = await replayEvent(evt, {
    targetUrl,
    secret: flags.secret ? String(flags.secret) : undefined,
    provider: flags.provider ? String(flags.provider) : undefined,
    retries: flags.retries ? Number.parseInt(String(flags.retries), 10) : config.defaultRetries,
    backoffMs: config.defaultBackoffMs,
    timeoutMs: config.defaultTimeoutMs,
  });
  store.recordReplay(evt.id, result);
  process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  return result;
}

export async function cmdStress({ store, args, flags, config }) {
  const id = args[0];
  const targetUrl = flags.target ? String(flags.target) : null;
  if (!id || !targetUrl) {
    throw new UsageError('Usage: hookforge stress <eventId> --target <url> [--count 10] [--concurrency 5]');
  }
  const evt = store.getById(id);
  if (!evt) throw new NotFoundError(`Event not found: ${id}`);

  const count = flags.count ? Number.parseInt(String(flags.count), 10) : 10;
  const concurrency = flags.concurrency ? Number.parseInt(String(flags.concurrency), 10) : 5;
  const report = await runIdempotencyStress(evt, {
    targetUrl,
    count,
    concurrency,
    timeoutMs: config.defaultTimeoutMs,
  });
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  return report;
}

export async function cmdChaos({ store, args, flags, config }) {
  const id = args[0];
  const targetUrl = flags.target ? String(flags.target) : null;
  const mode = flags.mode ? String(flags.mode) : 'tampered_signature';
  if (!id || !targetUrl) {
    throw new UsageError(
      `Usage: hookforge chaos <eventId> --target <url> --mode <${CHAOS_MODES.join('|')}>`,
    );
  }
  const evt = store.getById(id);
  if (!evt) throw new NotFoundError(`Event not found: ${id}`);

  const report = await runChaosScenario(evt, {
    targetUrl,
    mode,
    timeoutMs: config.defaultTimeoutMs,
  });
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  return report;
}

export function cmdExport({ store, args, flags }) {
  const id = args[0];
  if (!id) throw new UsageError('Usage: hookforge export <eventId> --format <curl|fetch|python|markdown>');
  const evt = store.getById(id);
  if (!evt) throw new NotFoundError(`Event not found: ${id}`);

  const format = String(flags.format ?? 'curl').toLowerCase();
  const targetUrl = flags.target ? String(flags.target) : undefined;
  const redact = flags['no-redact'] !== true;

  let out;
  if (format === 'curl') out = toCurl(evt, { targetUrl, redact });
  else if (format === 'fetch' || format === 'js') out = toFetchSnippet(evt, { targetUrl, redact });
  else if (format === 'python' || format === 'py') out = toPythonRequests(evt, { targetUrl, redact });
  else if (format === 'markdown' || format === 'md') out = toMarkdownReport(evt, { redact });
  else throw new UsageError(`Unsupported export format: ${format}`);

  process.stdout.write(`${out}\n`);
  return out;
}

export function cmdFixture({ args }) {
  const provider = args[0] ?? 'github';
  const fixture = getSampleFixture(provider);
  process.stdout.write(`${JSON.stringify(fixture, null, 2)}\n`);
  return fixture;
}

export function cmdDoctor({ config, store }) {
  const dirExists = fs.existsSync(path.dirname(config.storePath));
  const report = {
    ok: true,
    nodeVersion: process.version,
    platform: process.platform,
    storePath: config.storePath,
    storeDirReady: dirExists,
    capturedEvents: store.count(),
    defaultEndpoint: `http://${config.host}:${config.port}`,
  };
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  return report;
}
