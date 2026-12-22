export function renderDashboardHtml() {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>HookForge — Local Webhook Debugger</title>
  <style>
    :root {
      --bg: #07090f;
      --panel: rgba(16, 22, 36, 0.78);
      --border: rgba(148, 163, 184, 0.16);
      --text: #e2e8f0;
      --muted: #94a3b8;
      --accent: #38bdf8;
      --ok: #34d399;
      --warn: #fbbf24;
      --err: #fb7185;
      --mono: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: Inter, system-ui, -apple-system, sans-serif;
      background:
        radial-gradient(900px 500px at 10% -10%, rgba(56,189,248,0.16), transparent 60%),
        radial-gradient(700px 450px at 90% 10%, rgba(52,211,153,0.10), transparent 60%),
        var(--bg);
      color: var(--text);
      min-height: 100vh;
    }
    header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 16px 24px;
      border-bottom: 1px solid var(--border);
      backdrop-filter: blur(12px);
      background: rgba(7, 9, 15, 0.7);
      position: sticky;
      top: 0;
      z-index: 10;
    }
    .brand { display: flex; align-items: center; gap: 10px; font-weight: 700; letter-spacing: 0.2px; }
    .dot { width: 10px; height: 10px; border-radius: 999px; background: var(--ok); box-shadow: 0 0 12px var(--ok); }
    .stats { display: flex; gap: 16px; color: var(--muted); font-size: 13px; font-family: var(--mono); }
    main {
      display: grid;
      grid-template-columns: 360px 1fr;
      gap: 16px;
      padding: 18px 24px;
      height: calc(100vh - 61px);
    }
    .panel {
      background: var(--panel);
      border: 1px solid var(--border);
      border-radius: 14px;
      backdrop-filter: blur(16px);
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }
    .panel-head {
      padding: 12px 16px;
      border-bottom: 1px solid var(--border);
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      font-size: 13px;
      color: var(--muted);
    }
    .list { overflow-y: auto; flex: 1; padding: 8px; display: flex; flex-direction: column; gap: 8px; }
    .card {
      padding: 12px;
      border-radius: 10px;
      border: 1px solid var(--border);
      background: rgba(15, 23, 42, 0.65);
      cursor: pointer;
      transition: border-color 0.15s, background 0.15s;
    }
    .card:hover, .card.active {
      border-color: var(--accent);
      background: rgba(56, 189, 248, 0.08);
    }
    .row { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
    .badge {
      font-size: 11px;
      font-family: var(--mono);
      padding: 2px 7px;
      border-radius: 999px;
      background: rgba(56, 189, 248, 0.15);
      color: var(--accent);
      text-transform: uppercase;
    }
    .path { font-family: var(--mono); font-size: 12px; margin-top: 6px; color: var(--text); word-break: break-all; }
    .meta { font-size: 11px; color: var(--muted); margin-top: 4px; font-family: var(--mono); }
    .detail { padding: 16px; overflow-y: auto; flex: 1; display: flex; flex-direction: column; gap: 14px; }
    pre {
      margin: 0;
      padding: 12px;
      border-radius: 10px;
      background: rgba(2, 6, 23, 0.85);
      border: 1px solid var(--border);
      overflow-x: auto;
      font-family: var(--mono);
      font-size: 12px;
      line-height: 1.5;
      color: #cbd5e1;
    }
    input, button {
      background: rgba(15, 23, 42, 0.9);
      color: var(--text);
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 7px 10px;
      font-size: 12px;
    }
    button { cursor: pointer; background: rgba(56, 189, 248, 0.15); border-color: rgba(56, 189, 248, 0.35); }
    button:hover { background: rgba(56, 189, 248, 0.28); }
    .empty { color: var(--muted); text-align: center; padding: 48px 16px; font-size: 13px; }
  </style>
</head>
<body>
  <header>
    <div class="brand"><span class="dot" id="liveDot"></span>HookForge Live Inspector</div>
    <div class="stats">
      <span id="statTotal">events: 0</span>
      <span id="statStream">sse: connecting</span>
    </div>
  </header>
  <main>
    <section class="panel">
      <div class="panel-head">
        <input id="filter" placeholder="Filter provider or path..." style="flex:1" />
        <button id="refreshBtn">Refresh</button>
      </div>
      <div class="list" id="eventList"><div class="empty">Waiting for webhooks on /hooks/*</div></div>
    </section>
    <section class="panel">
      <div class="panel-head">
        <span id="detailTitle">Select an event to inspect</span>
        <div style="display:flex;gap:8px;align-items:center">
          <input id="replayUrl" placeholder="http://localhost:3000/api/webhook" style="width:240px" />
          <button id="replayBtn">Replay</button>
        </div>
      </div>
      <div class="detail" id="detailPane"><div class="empty">No event selected.</div></div>
    </section>
  </main>
  <script>
    let events = [];
    let selectedId = null;

    function fmt(obj) { return JSON.stringify(obj, null, 2); }
    function escapeHtml(s) {
      return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
    }

    function renderList() {
      const q = document.getElementById('filter').value.trim().toLowerCase();
      const filtered = events.filter(e =>
        !q || (e.provider||'').toLowerCase().includes(q) || (e.path||'').toLowerCase().includes(q) || (e.id||'').toLowerCase().includes(q)
      );
      document.getElementById('statTotal').textContent = 'events: ' + events.length;
      const list = document.getElementById('eventList');
      if (!filtered.length) {
        list.innerHTML = '<div class="empty">No matching webhooks yet.</div>';
        return;
      }
      list.innerHTML = filtered.map(e => \`
        <div class="card \${e.id === selectedId ? 'active' : ''}" data-id="\${e.id}">
          <div class="row">
            <span class="badge">\${escapeHtml(e.provider || 'unknown')}</span>
            <span class="meta">\${escapeHtml(e.method)} · \${e.bodySize}B</span>
          </div>
          <div class="path">\${escapeHtml(e.path)}</div>
          <div class="meta">\${escapeHtml(e.id)} · \${escapeHtml(new Date(e.receivedAt).toLocaleTimeString())}</div>
        </div>\`).join('');
      list.querySelectorAll('.card').forEach(el => {
        el.onclick = () => { selectedId = el.dataset.id; renderList(); renderDetail(); };
      });
    }

    function renderDetail() {
      const evt = events.find(e => e.id === selectedId);
      const pane = document.getElementById('detailPane');
      if (!evt) { pane.innerHTML = '<div class="empty">No event selected.</div>'; return; }
      document.getElementById('detailTitle').textContent = evt.method + ' ' + evt.path + ' (' + evt.id + ')';
      let prettyBody = evt.rawBody || '';
      try { prettyBody = fmt(JSON.parse(prettyBody)); } catch {}
      pane.innerHTML = \`
        <div><strong>Headers</strong><pre>\${escapeHtml(fmt(evt.headers || {}))}</pre></div>
        <div><strong>Payload</strong><pre>\${escapeHtml(prettyBody)}</pre></div>
        <div><strong>Replays (\${(evt.replays||[]).length})</strong><pre>\${escapeHtml(fmt(evt.replays || []))}</pre></div>
      \`;
    }

    async function loadEvents() {
      const res = await fetch('/api/events?limit=100');
      const data = await res.json();
      events = data.items || [];
      if (!selectedId && events[0]) selectedId = events[0].id;
      renderList();
      renderDetail();
    }

    document.getElementById('filter').oninput = renderList;
    document.getElementById('refreshBtn').onclick = loadEvents;
    document.getElementById('replayBtn').onclick = async () => {
      const targetUrl = document.getElementById('replayUrl').value.trim();
      if (!selectedId || !targetUrl) return alert('Select an event and enter a target URL.');
      const res = await fetch('/api/events/' + selectedId + '/replay', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ targetUrl })
      });
      const out = await res.json();
      alert('Replay status: ' + (out.final?.status ?? out.error ?? 'done'));
      loadEvents();
    };

    const es = new EventSource('/api/stream');
    es.onopen = () => { document.getElementById('statStream').textContent = 'sse: live'; };
    es.onerror = () => { document.getElementById('statStream').textContent = 'sse: reconnecting'; };
    es.addEventListener('webhook', (msg) => {
      const evt = JSON.parse(msg.data);
      events.unshift(evt);
      if (!selectedId) selectedId = evt.id;
      renderList();
      renderDetail();
    });

    loadEvents();
  </script>
</body>
</html>`;
}
