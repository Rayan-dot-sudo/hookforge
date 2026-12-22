# Changelog

## [1.0.0] - 2026-12-22

### Added
- Zero-dependency ESM core: config loader, structured ANSI/JSON logger, typed errors, timing-safe crypto helpers, size-guarded HTTP body reader, secret redaction engine, and append-only JSONL `EventStore` with query and prune support.
- Signature verifiers & signers with provider auto-detection for GitHub, Stripe, Meta/WhatsApp, Shopify, Slack, Twilio, and custom HMAC configurations.
- Recursive JSON structural diff engine, schema inference, and breaking schema drift detector.
- Realistic built-in webhook fixtures for GitHub, Stripe, WhatsApp, and Slack.
- Replay forwarder with timeout guard, exponential backoff + jitter retries, and HMAC re-signing.
- Concurrent idempotency stress tester with `p50`/`p95`/`p99` latency metrics.
- Chaos simulator (`duplicate_burst`, `tampered_signature`, `expired_timestamp`, `malformed_json`, `missing_headers`).
- Safe exporters for cURL, JavaScript `fetch()`, Python `requests`, and redacted Markdown incident reports.
- Local HTTP capture server with live SSE hub, REST API, and embedded obsidian glassmorphic dashboard.
- Full CLI suite (`start`, `list`, `inspect`, `prune`, `verify`, `diff`, `drift`, `replay`, `stress`, `chaos`, `export`, `fixture`, `doctor`).
- GitHub Actions CI workflow across Node.js 20, 22, and 24.
- Unit & integration test suite (26 tests passing on `node:test`).
