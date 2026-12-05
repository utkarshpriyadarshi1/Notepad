/* eslint-env node */

function escapeHtml(str) {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

/**
 * Renders the Backend Service Welcome Page with live health status, pricing tiers,
 * deployment info, and interactive API endpoint links.
 */
function renderBackendWelcomeHtml({ health, tiersPayload, hasFrontend }) {
    const statusColor = health.status === 'HEALTHY'
        ? '#10b981'
        : health.status === 'DEGRADED'
            ? '#f59e0b'
            : '#ef4444';

    const memUsedMb = Math.round(health.process.heapUsedBytes / 1024 / 1024);
    const rssMb = Math.round(health.process.rssBytes / 1024 / 1024);

    const tiersHtml = tiersPayload.tiers.map(tier => {
        const isCurrent = tier.id === tiersPayload.activeTierId;
        return `
        <div class="card tier-card ${isCurrent ? 'active-tier' : ''}">
            <div class="tier-head">
                <span class="tier-name">${escapeHtml(tier.name)}</span>
                <span class="badge">${escapeHtml(isCurrent ? 'Active' : tier.badge)}</span>
            </div>
            <div class="price">${escapeHtml(tiersPayload.currencySymbol)}${tier.monthlyPrice}<span>/mo</span></div>
            <p class="muted">${escapeHtml(tier.tagline)}</p>
            <ul>
                ${tier.features.map(f => `<li>${escapeHtml(f)}</li>`).join('')}
            </ul>
        </div>`;
    }).join('');

    const checksHtml = health.checks.map(chk => `
        <tr>
            <td><strong>${escapeHtml(chk.name)}</strong></td>
            <td><span class="pill pill-${escapeHtml(chk.status.toLowerCase())}">${escapeHtml(chk.status)}</span></td>
            <td class="mono">${escapeHtml(chk.detail)}</td>
            <td class="mono">${chk.latencyMs}ms</td>
        </tr>
    `).join('');

    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${escapeHtml(health.app.name)} — Backend Service Welcome</title>
<style>
  :root {
    --bg: #0b1120;
    --panel: rgba(15, 23, 42, 0.85);
    --border: rgba(148, 163, 184, 0.16);
    --text: #e2e8f0;
    --muted: #94a3b8;
    --accent: #6366f1;
    --status: ${statusColor};
  }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif;
    background: radial-gradient(circle at top right, rgba(99, 102, 241, 0.18), transparent 40%),
                radial-gradient(circle at bottom left, rgba(16, 185, 129, 0.12), transparent 35%),
                var(--bg);
    color: var(--text);
    line-height: 1.5;
    padding: 32px 20px;
  }
  .container { max-width: 1080px; margin: 0 auto; }
  .hero {
    background: var(--panel);
    border: 1px solid var(--border);
    border-radius: 20px;
    padding: 28px;
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 20px;
    backdrop-filter: blur(12px);
  }
  .hero h1 { margin: 0 0 6px; font-size: 26px; letter-spacing: -0.02em; }
  .subtitle { color: var(--muted); font-size: 14px; margin: 0; }
  .status-box {
    display: flex; align-items: center; gap: 10px;
    padding: 10px 16px; border-radius: 12px;
    background: rgba(255,255,255,0.03); border: 1px solid var(--border);
    font-size: 13px; font-weight: 700;
  }
  .dot { width: 10px; height: 10px; border-radius: 50%; background: var(--status); box-shadow: 0 0 12px var(--status); }
  .actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 16px; }
  .btn {
    display: inline-block; padding: 9px 15px; border-radius: 10px;
    text-decoration: none; font-size: 13px; font-weight: 600;
    border: 1px solid var(--border); color: var(--text);
    background: rgba(255,255,255,0.04);
  }
  .btn-primary { background: var(--accent); border-color: var(--accent); color: #fff; }
  .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 16px; margin-top: 20px; }
  .card {
    background: var(--panel);
    border: 1px solid var(--border);
    border-radius: 16px;
    padding: 18px;
  }
  .kpi-label { font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; color: var(--muted); font-weight: 700; }
  .kpi-val { font-size: 22px; font-weight: 800; margin-top: 6px; }
  h2 { font-size: 15px; text-transform: uppercase; letter-spacing: 0.08em; color: var(--muted); margin: 28px 0 12px; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; }
  th, td { text-align: left; padding: 10px 12px; border-bottom: 1px solid var(--border); }
  th { color: var(--muted); font-size: 11px; text-transform: uppercase; letter-spacing: 0.06em; }
  .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 12px; color: #cbd5e1; }
  .pill { padding: 3px 9px; border-radius: 999px; font-size: 11px; font-weight: 700; }
  .pill-healthy { background: rgba(16,185,129,0.15); color: #34d399; }
  .pill-degraded { background: rgba(245,158,11,0.15); color: #fbbf24; }
  .pill-unhealthy { background: rgba(239,68,68,0.15); color: #f87171; }
  .pill-idle { background: rgba(148,163,184,0.15); color: #cbd5e1; }
  .tier-card.active-tier { border-color: var(--accent); box-shadow: 0 0 0 1px var(--accent); }
  .tier-head { display: flex; justify-content: space-between; align-items: center; }
  .tier-name { font-weight: 800; font-size: 16px; }
  .badge { font-size: 10px; text-transform: uppercase; padding: 3px 8px; border-radius: 999px; background: rgba(99,102,241,0.2); color: #a5b4fc; font-weight: 700; }
  .price { font-size: 28px; font-weight: 800; margin: 10px 0 4px; }
  .price span { font-size: 13px; color: var(--muted); font-weight: 500; }
  .muted { color: var(--muted); font-size: 12px; margin: 0 0 12px; }
  ul { margin: 0; padding-left: 18px; font-size: 12px; color: #cbd5e1; }
  li { margin-bottom: 5px; }
  footer { margin-top: 28px; text-align: center; font-size: 12px; color: var(--muted); }
</style>
</head>
<body>
  <div class="container">
    <section class="hero">
      <div>
        <h1>${escapeHtml(health.app.name)} Backend Gateway <span class="badge">v${escapeHtml(health.app.version)}</span></h1>
        <p class="subtitle">Mode: <strong>${escapeHtml(health.app.deploymentMode)}</strong> · Node ${escapeHtml(health.app.nodeVersion)} · Active Tier: <strong>${escapeHtml(tiersPayload.activeTier.name)}</strong></p>
        <div class="actions">
          ${hasFrontend ? '<a class="btn btn-primary" href="/">Open Frontend Workspace</a>' : ''}
          <a class="btn" href="/api/health">Health Metrics JSON</a>
          <a class="btn" href="/metrics">Prometheus /metrics</a>
          <a class="btn" href="/api/tiers">Pricing Tiers API</a>
          <a class="btn" href="/health">Liveness Probe</a>
        </div>
      </div>
      <div class="status-box">
        <span class="dot"></span>
        <span>STATUS: ${escapeHtml(health.status)}</span>
      </div>
    </section>

    <div class="grid">
      <div class="card">
        <div class="kpi-label">Process Uptime</div>
        <div class="kpi-val">${health.app.uptimeSeconds}s</div>
      </div>
      <div class="card">
        <div class="kpi-label">Heap / RSS Memory</div>
        <div class="kpi-val">${memUsedMb} MB / ${rssMb} MB</div>
      </div>
      <div class="card">
        <div class="kpi-label">System RAM Load</div>
        <div class="kpi-val">${health.system.usedMemPercent}% (${health.system.cpuCount} vCPU)</div>
      </div>
      <div class="card">
        <div class="kpi-label">Sync Engine</div>
        <div class="kpi-val">${escapeHtml(health.workerStatus)}</div>
      </div>
    </div>

    <h2>Subsystem Health Checks</h2>
    <div class="card" style="padding: 0; overflow-x: auto;">
      <table>
        <thead>
          <tr><th>Subsystem</th><th>Status</th><th>Details</th><th>Latency</th></tr>
        </thead>
        <tbody>${checksHtml}</tbody>
      </table>
    </div>

    <h2>Pricing & Deployment Tiers</h2>
    <div class="grid">${tiersHtml}</div>

    <footer>
      ${escapeHtml(health.app.name)} Backend API &amp; Telemetry Server · Host: ${escapeHtml(health.system.hostname)} (${escapeHtml(health.system.platform)}/${escapeHtml(health.system.arch)})
    </footer>
  </div>
</body>
</html>`;
}

module.exports = { renderBackendWelcomeHtml };
