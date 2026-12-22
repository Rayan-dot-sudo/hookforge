import { loadConfig } from '../core/config.js';
import { EventStore } from '../core/store.js';
import { HookForgeError, UsageError, EXIT_CODES } from '../core/errors.js';
import { parseArgs, renderHelp } from './args.js';
import { cmdStart, cmdList, cmdInspect, cmdPrune } from './commands/core.js';
import { cmdVerify, cmdDiff, cmdDrift } from './commands/analyze.js';
import {
  cmdReplay,
  cmdStress,
  cmdChaos,
  cmdExport,
  cmdFixture,
  cmdDoctor,
} from './commands/replay.js';

export async function runCli(argv = process.argv.slice(2)) {
  const { command, args, flags } = parseArgs(argv);
  const config = loadConfig({
    storePath: flags.store ? String(flags.store) : undefined,
    port: flags.port ? Number.parseInt(String(flags.port), 10) : undefined,
    host: flags.host ? String(flags.host) : undefined,
  });
  const store = new EventStore(config.storePath);
  const ctx = { config, store, args, flags };

  try {
    switch (command) {
      case 'start':
        return await cmdStart(ctx);
      case 'list':
        return cmdList(ctx);
      case 'inspect':
        return cmdInspect(ctx);
      case 'prune':
        return cmdPrune(ctx);
      case 'verify':
        return cmdVerify(ctx);
      case 'diff':
        return cmdDiff(ctx);
      case 'drift':
        return cmdDrift(ctx);
      case 'replay':
        return await cmdReplay(ctx);
      case 'stress':
        return await cmdStress(ctx);
      case 'chaos':
        return await cmdChaos(ctx);
      case 'export':
        return cmdExport(ctx);
      case 'fixture':
        return cmdFixture(ctx);
      case 'doctor':
        return cmdDoctor(ctx);
      case 'help':
      case '--help':
      case '-h':
        process.stdout.write(renderHelp());
        return EXIT_CODES.OK;
      default:
        throw new UsageError(`Unknown command "${command}". Run "hookforge help" for usage.`);
    }
  } catch (err) {
    const code = err instanceof HookForgeError ? err.exitCode : EXIT_CODES.ERROR;
    process.stderr.write(`Error: ${err?.message ?? String(err)}\n`);
    process.exitCode = code;
    return code;
  }
}
