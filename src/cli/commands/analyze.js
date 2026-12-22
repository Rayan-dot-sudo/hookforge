import { NotFoundError, UsageError, VerificationError } from '../../core/errors.js';
import { tryParseJson } from '../../core/http.js';
import { verifyWebhook } from '../../verify/index.js';
import { diffPayloads, summarizeDiff } from '../../diff/index.js';
import { detectSchemaDrift } from '../../diff/drift.js';

export function cmdVerify({ store, args, flags, config }) {
  const id = args[0];
  if (!id) throw new UsageError('Usage: hookforge verify <eventId> --secret <secret>');
  const evt = store.getById(id);
  if (!evt) throw new NotFoundError(`Event not found: ${id}`);

  const secret = flags.secret ? String(flags.secret) : process.env.HOOKFORGE_SECRET;
  const provider = flags.provider ? String(flags.provider) : evt.provider;
  const result = verifyWebhook(provider, {
    headers: evt.headers,
    rawBody: evt.rawBody,
    secret,
    toleranceSeconds: config.toleranceSeconds,
    url: flags.url ? String(flags.url) : undefined,
  });

  process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  if (!result.valid) {
    throw new VerificationError(result.reason ?? 'Signature verification failed', result);
  }
  return result;
}

export function cmdDiff({ store, args }) {
  const [idA, idB] = args;
  if (!idA || !idB) throw new UsageError('Usage: hookforge diff <eventIdA> <eventIdB>');
  const evtA = store.getById(idA);
  const evtB = store.getById(idB);
  if (!evtA || !evtB) throw new NotFoundError('One or both events were not found');

  const a = tryParseJson(evtA.rawBody);
  const b = tryParseJson(evtB.rawBody);
  if (!a.ok || !b.ok) throw new UsageError('Both events must contain valid JSON bodies');

  const changes = diffPayloads(a.value, b.value);
  const output = { summary: summarizeDiff(changes), changes };
  process.stdout.write(`${JSON.stringify(output, null, 2)}\n`);
  return output;
}

export function cmdDrift({ store, args }) {
  const [idA, idB] = args;
  if (!idA || !idB) throw new UsageError('Usage: hookforge drift <baselineId> <candidateId>');
  const evtA = store.getById(idA);
  const evtB = store.getById(idB);
  if (!evtA || !evtB) throw new NotFoundError('One or both events were not found');

  const a = tryParseJson(evtA.rawBody);
  const b = tryParseJson(evtB.rawBody);
  if (!a.ok || !b.ok) throw new UsageError('Both events must contain valid JSON bodies');

  const report = detectSchemaDrift(a.value, b.value);
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  return report;
}
