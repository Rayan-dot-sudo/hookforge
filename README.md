# HookForge

**Local-first webhook debugger, HMAC signature verifier, schema drift detector, replay engine, chaos simulator, and real-time dashboard — with zero runtime dependencies.**

Built for developers integrating **GitHub, Stripe, WhatsApp/Meta, Shopify, Slack, Twilio**, and custom webhook providers.

![Node.js](https://img.shields.io/badge/node-%3E%3D20-339933?logo=node.js&logoColor=white)
![Dependencies](https://img.shields.io/badge/dependencies-0-38bdf8)
![License](https://img.shields.io/badge/license-MIT-34d399)

---

## Features

- **Live Webhook Capture Server + Dashboard**: Ingests webhooks on `/hooks/*`, persists to append-only JSONL, and streams events live to an embedded dark glassmorphic dashboard via SSE.
- **7 Signature Verifiers + Auto-Detection**: Timing-safe HMAC verification and signing for **GitHub, Stripe, WhatsApp/Meta, Shopify, Slack, Twilio**, and **custom HMAC** schemes (including timestamp replay-window protection).
- **Payload Diff & Breaking Schema Drift Detector**: Recursive structural JSON diffing, automatic schema inference, and breaking-vs-additive severity scoring.
- **Deterministic Replay Engine**: Forward captured webhooks to any local or staging URL with timeout guards, exponential backoff + jitter retries, header overrides, and HMAC re-signing.
- **Idempotency Stress Tester**: Fires concurrent duplicate bursts and reports response status consistency, unique body counts, and `p50` / `p95` / `p99` latencies.
- **Chaos Simulator**: Tests how your handler reacts to `tampered_signature`, `expired_timestamp`, `malformed_json`, `missing_headers`, and `duplicate_burst`.
- **Safe Exporters & Secret Redaction**: Generates `cURL`, JavaScript `fetch()`, Python `requests`, and redacted Markdown incident reports.

---

## Quick Start

```bash
# Run directly with Node.js >= 20 (zero npm install needed!)
node bin/hookforge.js start --port 4040

# Open live dashboard
# http://127.0.0.1:4040

# Check local environment
node bin/hookforge.js doctor

# Run the full test suite
npm test
```

Send a test webhook to your running instance:

```bash
curl -X POST http://127.0.0.1:4040/hooks/stripe \
  -H "Content-Type: application/json" \
  -H "Stripe-Signature: t=1700000000,v1=abc" \
  -d '{"id":"evt_1","type":"payment_intent.succeeded","amount":4900}'
```

---

## CLI Reference

| Command | Description |
| --- | --- |
| `hookforge start [--port 4040]` | Start capture server & live SSE dashboard |
| `hookforge list [--provider stripe]` | List captured webhook events |
| `hookforge inspect <id>` | Inspect redacted headers, payload, and replays |
| `hookforge prune [--max-age 14]` | Remove old or excess events |
| `hookforge verify <id> --secret <sec>` | Verify webhook signature (auto-detects provider) |
| `hookforge diff <idA> <idB>` | Structural JSON diff between two events |
| `hookforge drift <idA> <idB>` | Detect breaking schema drift |
| `hookforge replay <id> --target <url>` | Replay with retries, backoff, and optional re-signing |
| `hookforge stress <id> --target <url>` | Concurrent idempotency test with latency percentiles |
| `hookforge chaos <id> --target <url> --mode <mode>` | Chaos test (`tampered_signature`, `expired_timestamp`, `malformed_json`, `missing_headers`, `duplicate_burst`) |
| `hookforge export <id> --format <curl\|fetch\|python\|markdown>` | Export reproducible snippet or report |
| `hookforge fixture <provider>` | Print sample payload (`github`, `stripe`, `whatsapp`, `slack`) |
| `hookforge doctor` | Check Node version, store path, and readiness |

---

## Programmatic API

```js
import { verifyWebhook, detectSchemaDrift, replayEvent } from 'hookforge';

const check = verifyWebhook('stripe', {
  headers: req.headers,
  rawBody,
  secret: process.env.STRIPE_WEBHOOK_SECRET,
  toleranceSeconds: 300,
});

if (!check.valid) {
  console.error('Rejected webhook:', check.reason);
}
```

---

## Architecture & Testing

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for module boundaries and security design.

```bash
npm test
```

Runs 26 unit and integration tests using Node's built-in `node:test` runner — covering crypto, redaction, JSONL storage, all 7 signature verifiers, schema drift, replay retries, concurrency stress, chaos modes, exporters, HTTP capture server, and CLI execution.

---

## License

MIT © 2026 [Muhammad Rayan Zubair (Devzk)](https://devzk.dev)
