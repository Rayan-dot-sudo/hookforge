import { createHookForgeServer } from '../../server/index.js';
import { NotFoundError } from '../../core/errors.js';
import { redactHeaders, redactObject } from '../../core/redact.js';
import { tryParseJson } from '../../core/http.js';

export async function cmdStart({ config, flags, store }) {
  const port = flags.port ? Number.parseInt(String(flags.port), 10) : config.port;
  const host = flags.host ? String(flags.host) : config.host;
  const app = createHookForgeServer({ ...config, host, port, store });
  const info = await app.listen();

  process.stdout.write(`HookForge listening on ${info.url}\n`);
  process.stdout.write(`Dashboard:   ${info.url}/\n`);
  process.stdout.write(`Capture URL: ${info.url}/hooks/<provider>\n`);
  process.stdout.write(`Store:       ${config.storePath}\n`);

  const shutdown = async () => {
    await app.close();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
  return { server: app, info };
}

export function cmdList({ store, flags }) {
  const limit = flags.limit ? Number.parseInt(String(flags.limit), 10) : 25;
  const result = store.query({
    provider: flags.provider ? String(flags.provider) : undefined,
    method: flags.method ? String(flags.method) : undefined,
    limit,
  });

  if (flags.json) {
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
    return result;
  }

  if (!result.items.length) {
    process.stdout.write('No captured webhook events found.\n');
    return result;
  }

  for (const e of result.items) {
    process.stdout.write(
      `${e.id}  ${String(e.provider).padEnd(9)}  ${e.method.padEnd(6)}  ${e.path}  (${e.bodySize}B)\n`,
    );
  }
  return result;
}

export function cmdInspect({ store, args, flags }) {
  const id = args[0];
  if (!id) throw new NotFoundError('Usage: hookforge inspect <eventId>');
  const evt = store.getById(id);
  if (!evt) throw new NotFoundError(`Event not found: ${id}`);

  const redact = flags['no-redact'] !== true;
  const parsed = tryParseJson(evt.rawBody);
  const view = {
    ...evt,
    headers: redact ? redactHeaders(evt.headers) : evt.headers,
    parsedBody: parsed.ok ? (redact ? redactObject(parsed.value) : parsed.value) : null,
  };

  process.stdout.write(`${JSON.stringify(view, null, 2)}\n`);
  return view;
}

export function cmdPrune({ store, config, flags }) {
  const maxAgeDays = flags['max-age'] ? Number.parseInt(String(flags['max-age']), 10) : config.maxAgeDays;
  const maxEvents = flags['max-events'] ? Number.parseInt(String(flags['max-events']), 10) : config.maxEvents;
  const outcome = store.prune({ maxAgeDays, maxEvents });
  process.stdout.write(`${JSON.stringify(outcome, null, 2)}\n`);
  return outcome;
}
