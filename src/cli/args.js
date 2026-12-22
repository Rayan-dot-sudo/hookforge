export function parseArgs(argv = []) {
  const positionals = [];
  const flags = {};

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--') {
      positionals.push(...argv.slice(i + 1));
      break;
    }
    if (token.startsWith('--')) {
      const stripped = token.slice(2);
      const eqIdx = stripped.indexOf('=');
      if (eqIdx !== -1) {
        const key = stripped.slice(0, eqIdx);
        flags[key] = stripped.slice(eqIdx + 1);
      } else {
        const next = argv[i + 1];
        if (next && !next.startsWith('-')) {
          flags[stripped] = next;
          i += 1;
        } else {
          flags[stripped] = true;
        }
      }
    } else if (token.startsWith('-') && token.length === 2) {
      const key = token.slice(1);
      const next = argv[i + 1];
      if (next && !next.startsWith('-')) {
        flags[key] = next;
        i += 1;
      } else {
        flags[key] = true;
      }
    } else {
      positionals.push(token);
    }
  }

  return {
    command: positionals[0] ?? 'help',
    args: positionals.slice(1),
    flags,
  };
}

export function renderHelp() {
  return `
HookForge v1.0.0 — Local-First Webhook Debugger & Chaos Toolkit

USAGE:
  hookforge <command> [options]

COMMANDS:
  start                 Start local capture server + live web dashboard
  list                  List captured webhook events
  inspect <id>          Inspect headers, payload, and replays for an event
  prune                 Remove old or excess events from local store
  verify <id>           Verify HMAC signature for a captured event
  diff <idA> <idB>      Structural JSON diff between two events
  drift <idA> <idB>     Detect breaking schema drift between two events
  replay <id>           Replay a captured event to a target URL
  stress <id>           Fire concurrent duplicates to test idempotency
  chaos <id>            Run chaos scenario (tamper/expired/malformed/burst)
  export <id>           Export event as curl, fetch, python, or markdown
  fixture <provider>    Print realistic sample payload (github/stripe/whatsapp/slack)
  doctor                Verify local Node.js runtime, store, and environment
  help                  Show this help message

COMMON OPTIONS:
  --port <num>          Server port (default: 4040)
  --host <addr>         Server host (default: 127.0.0.1)
  --store <path>        Path to JSONL event store
  --provider <name>     Provider filter or verifier override
  --secret <value>      Signing secret for verify or replay re-signing
  --target <url>        Destination URL for replay/stress/chaos
  --format <fmt>        Export format: curl | fetch | python | markdown
  --json                Emit machine-readable JSON output
`.trimStart();
}
