# HookForge Architecture

HookForge is designed around **zero runtime dependencies**, deterministic local persistence, and composable modules so both the CLI and programmatic API share identical behavior.

## Module Overview

```text
bin/hookforge.js         CLI entrypoint
src/index.js             Public ESM library exports
src/core/
  config.js              Environment + flag configuration loader
  logger.js              Structured ANSI / JSON logger
  errors.js              Typed error hierarchy with exit codes
  crypto.js              Timing-safe comparisons, HMAC, SHA-256, IDs
  http.js                Raw body reader (size-guarded), header normalizer
  redact.js              Secret/header/PII redaction helpers
  store.js               Append-only JSONL event store with query & prune
src/verify/
  index.js               Provider registry & auto-detection
  github.js              GitHub X-Hub-Signature-256
  stripe.js              Stripe-Signature (t=, v1=, tolerance window)
  whatsapp.js            Meta / WhatsApp X-Hub-Signature-256
  shopify.js             Shopify X-Shopify-Hmac-Sha256 (base64)
  slack.js               Slack v0 signature + replay protection
  twilio.js              Twilio HMAC-SHA1 request URL + sorted params
  custom.js              Configurable header, algorithm, encoding, prefix
src/diff/
  index.js               Recursive structural JSON diff
  schema.js              JSON schema inference from captured payloads
  drift.js               Breaking vs additive schema drift detector
src/replay/
  forwarder.js           HTTP forwarder with AbortController timeout
  retry.js               Exponential backoff + jitter retry policy
  index.js               Replay orchestrator with optional re-signing
  stress.js              Concurrent idempotency tester + p50/p95/p99 stats
  chaos.js               Tamper, expiry, malformed JSON, duplicate bursts
src/export/
  curl.js                Safe shell-escaped cURL generator
  snippets.js            JS fetch() and Python requests generators
  markdown.js            Redacted Markdown incident reports
src/server/
  index.js               Local HTTP capture server
  sse.js                 Server-Sent Events live broadcast hub
  api.js                 REST API for events, replay, diff, stats
  dashboard.js           Embedded obsidian glassmorphic UI
src/cli/
  args.js                Zero-dependency argument parser & help text
  index.js               Command router
  commands/              Subcommand handlers
```

## Security Design

- All HMAC checks use `crypto.timingSafeEqual` via `safeCompare`.
- Incoming request bodies are capped by `maxBodyBytes` (default 5 MB) to avoid memory exhaustion.
- Sensitive headers (`Authorization`, `Cookie`, `X-API-Key`, etc.) and secret-like JSON keys are redacted by default in exports and `inspect` output.
- Replay requests strip hop-by-hop headers and support fresh HMAC re-signing for target secrets.
