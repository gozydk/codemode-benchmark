import { aggregateArtifact } from "./aggregate";
import type { BenchmarkArtifact, BenchmarkSample } from "./types";

function escapeHtml(value: unknown): string {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function percent(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}

function number(value: number | null): string {
  return value === null ? "n/a" : value.toFixed(1);
}

function sampleDetails(sample: BenchmarkSample): string {
  const result = sample.passed ? "pass" : "fail";
  const code = sample.code
    ? `<h4>Generated program</h4><pre>${escapeHtml(sample.code)}</pre>`
    : "";
  return `<details class="sample ${result}">
    <summary><span>${escapeHtml(sample.scenarioId)}</span><span>${escapeHtml(sample.strategy)}</span><strong>${result}</strong></summary>
    <div class="sample-grid">
      <div><h4>Output</h4><pre>${escapeHtml(JSON.stringify(sample.output ?? sample.rawText, null, 2))}</pre></div>
      <div><h4>Trace</h4><pre>${escapeHtml(JSON.stringify(sample.trace, null, 2))}</pre></div>
    </div>
    ${code}
    ${sample.error ? `<p class="error">${escapeHtml(sample.error)}</p>` : ""}
  </details>`;
}

export function renderReport(artifact: BenchmarkArtifact): string {
  const rows = aggregateArtifact(artifact);
  const overall = rows.filter((row) => row.category === "all");
  const direct = overall.find((row) => row.strategy === "direct");
  const codemode = overall.find((row) => row.strategy === "codemode");
  const banner =
    artifact.kind === "scripted"
      ? `<div class="warning"><strong>Scripted demonstration.</strong> These values validate the runner and report; they are not model benchmark results.</div>`
      : "";
  const tableRows = rows
    .map(
      (row) => `<tr>
        <td><span class="pill ${row.strategy}">${row.strategy}</span></td>
        <td>${escapeHtml(row.category)}</td>
        <td>${row.passed}/${row.samples}</td>
        <td>${percent(row.passRate)} <small>${percent(row.confidenceLow)}–${percent(row.confidenceHigh)}</small></td>
        <td>${number(row.meanTurns)}</td>
        <td>${number(row.meanToolCalls)}</td>
        <td>${number(row.meanTokens)}</td>
        <td>${number(row.meanDurationMs)}</td>
      </tr>`,
    )
    .join("");

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Code Mode Benchmark</title>
  <style>
    :root { color-scheme: light; --ink:#171713; --muted:#67675f; --paper:#f5f4ed; --card:#fff; --line:#d9d7ca; --code:#15231d; --accent:#5d45d6; --direct:#b95c16; }
    * { box-sizing:border-box; }
    body { margin:0; background:var(--paper); color:var(--ink); font:15px/1.55 ui-sans-serif,system-ui,sans-serif; }
    main { max-width:1180px; margin:auto; padding:64px 24px 96px; }
    h1 { max-width:780px; margin:0; font:700 clamp(42px,8vw,88px)/.95 ui-sans-serif,system-ui; letter-spacing:-.06em; }
    .lede { max-width:720px; margin:28px 0 40px; color:var(--muted); font-size:20px; }
    .warning { margin:24px 0; padding:16px 18px; border:1px solid #d99c51; background:#fff2d9; border-radius:10px; }
    .cards { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:16px; margin:36px 0 52px; }
    .card { padding:24px; border:1px solid var(--line); border-radius:14px; background:var(--card); }
    .card span { color:var(--muted); text-transform:uppercase; letter-spacing:.08em; font-size:12px; }
    .card strong { display:block; margin-top:8px; font-size:44px; letter-spacing:-.04em; }
    h2 { margin:54px 0 18px; font-size:26px; letter-spacing:-.03em; }
    .table-wrap { overflow:auto; border:1px solid var(--line); border-radius:14px; background:var(--card); }
    table { width:100%; border-collapse:collapse; white-space:nowrap; }
    th,td { padding:13px 14px; border-bottom:1px solid var(--line); text-align:right; }
    th:first-child,td:first-child,th:nth-child(2),td:nth-child(2) { text-align:left; }
    th { color:var(--muted); font-size:12px; text-transform:uppercase; letter-spacing:.06em; }
    small { display:block; color:var(--muted); }
    .pill { display:inline-block; padding:3px 9px; color:#fff; border-radius:999px; font-size:12px; }
    .pill.direct { background:var(--direct); } .pill.codemode { background:var(--accent); }
    details.sample { margin:10px 0; border:1px solid var(--line); border-radius:10px; background:var(--card); }
    details.fail { border-color:#d47b7b; }
    summary { cursor:pointer; display:grid; grid-template-columns:1fr 120px 60px; gap:16px; padding:14px 16px; }
    summary strong { text-align:right; }
    .sample-grid { display:grid; grid-template-columns:1fr 1fr; gap:16px; padding:0 16px 16px; }
    h4 { margin:10px 0 6px; color:var(--muted); }
    pre { overflow:auto; margin:0 16px 16px; padding:14px; border-radius:8px; background:var(--code); color:#e9f5ed; font:12px/1.5 ui-monospace,SFMono-Regular,monospace; }
    .sample-grid pre { margin:0; }
    .error { color:#9e2828; padding:0 16px 16px; }
    footer { margin-top:48px; color:var(--muted); }
    @media (max-width:720px) { .cards,.sample-grid { grid-template-columns:1fr; } summary { grid-template-columns:1fr auto; } summary span:nth-child(2) { display:none; } }
  </style>
</head>
<body><main>
  <h1>Code Mode Benchmark</h1>
  <p class="lede">Direct tool calling and generated programs, tested against the same business tasks, capabilities, data, and deterministic assertions.</p>
  ${banner}
  <div class="cards">
    <div class="card"><span>Direct pass rate</span><strong>${direct ? percent(direct.passRate) : "n/a"}</strong></div>
    <div class="card"><span>Code Mode pass rate</span><strong>${codemode ? percent(codemode.passRate) : "n/a"}</strong></div>
  </div>
  <h2>Results</h2>
  <div class="table-wrap"><table><thead><tr><th>Strategy</th><th>Category</th><th>Passed</th><th>Pass rate (95% CI)</th><th>Turns</th><th>Tool calls</th><th>Tokens</th><th>Latency ms</th></tr></thead><tbody>${tableRows}</tbody></table></div>
  <h2>Raw runs</h2>
  ${artifact.samples.map(sampleDetails).join("")}
  <footer>Model: ${escapeHtml(artifact.model)} · ${artifact.repetitions} repetitions · generated ${escapeHtml(artifact.generatedAt)}</footer>
</main></body></html>`;
}
