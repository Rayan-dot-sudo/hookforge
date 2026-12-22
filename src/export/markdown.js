import { redactHeaders, redactObject } from '../core/redact.js';
import { tryParseJson } from '../core/http.js';

export function toMarkdownReport(event, { redact = true } = {}) {
  const headers = redact ? redactHeaders(event.headers ?? {}) : (event.headers ?? {});
  const parsed = tryParseJson(event.rawBody ?? '');
  const bodyBlock = parsed.ok
    ? JSON.stringify(redact ? redactObject(parsed.value) : parsed.value, null, 2)
    : (event.rawBody ?? '');

  const headerRows = Object.entries(headers)
    .map(([k, v]) => `| \`${k}\` | \`${String(v).replace(/\|/g, '\\|')}\` |`)
    .join('\n');

  const replayRows = (event.replays ?? [])
    .map(
      (r) =>
        `- **${r.replayedAt ?? 'n/a'}** → \`${r.targetUrl ?? 'n/a'}\` (status: \`${r.final?.status ?? r.status ?? 'n/a'}\`)`,
    )
    .join('\n');

  return [
    `# Webhook Incident Report: \`${event.id}\``,
    '',
    `- **Provider:** \`${event.provider ?? 'unknown'}\``,
    `- **Received:** \`${event.receivedAt ?? 'n/a'}\``,
    `- **Request:** \`${event.method ?? 'POST'} ${event.path ?? '/'}\``,
    `- **Size:** ${event.bodySize ?? 0} bytes`,
    `- **SHA-256:** \`${event.bodyHash ?? 'n/a'}\``,
    '',
    '## Headers',
    '',
    '| Header | Value |',
    '| --- | --- |',
    headerRows || '| _none_ | _none_ |',
    '',
    '## Payload',
    '',
    `\`\`\`${parsed.ok ? 'json' : 'text'}`,
    bodyBlock,
    '\`\`\`',
    ...(replayRows ? ['', '## Replay History', '', replayRows] : []),
    '',
  ].join('\n');
}
