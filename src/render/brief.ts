/**
 * Brief renderer. Plain HTML with inline styles, no external assets, so it can
 * be emailed as-is or opened offline.
 */

import type { Finding } from '../types.js';

export interface BriefPriceRow {
  label: string;
  amount: number;
  currency: string;
  source: string;
}

export interface BriefConfirmRow {
  label: string;
  competitor: string;
  confidence: number;
  method: string;
}

export interface BriefFailure {
  url: string;
  reason: string;
}

export interface BriefInput {
  tenantName: string;
  generatedAt: string;
  narrative: string;
  /** Deterministic or model-written advice, already validated. */
  strategy: string;
  findings: Finding[];
  prices: BriefPriceRow[];
  confirm: BriefConfirmRow[];
  unmatched: string[];
  failures: BriefFailure[];
  ruleVersion: string;
}

const esc = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const money = (amount: number, currency: string): string =>
  `${new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(amount)} ${currency}`;

const FINDING_LABEL: Record<string, string> = {
  PRICE_DROP: 'Competitor price fell',
  PRICE_RISE: 'Competitor price rose',
  STOCK_OUT: 'Competitor out of stock',
  PRICE_RISES_3: 'Three price rises in a row',
  COMPETITOR_UNDERCUTS: 'Competitor undercuts you',
  PRICE_ADVANTAGE: 'You undercut the competitor',
  RANK_DROP: 'Search position fell',
  DROPPED_OUT_OF_TOP_10: 'Left the top 10',
  COMPETITOR_OVERTAKES_US: 'Competitor overtook you',
};

function findingRow(finding: Finding): string {
  const label = FINDING_LABEL[finding.type] ?? finding.type;
  const unit = finding.unit === 'price' ? '' : finding.unit === 'position' ? ' (rank)' : '';
  const before = finding.oldValue === null ? '-' : String(finding.oldValue);
  const after = finding.newValue === null ? '-' : String(finding.newValue);

  return `<tr>
      <td><strong>${esc(label)}</strong><br><span class="muted">${esc(finding.subjectId)}${unit}</span></td>
      <td class="num">${esc(before)}</td>
      <td class="num">${esc(after)}</td>
    </tr>`;
}

export interface BriefTracking {
  /** Public origin, no trailing slash. */
  baseUrl: string;
  tenantKey: string;
  runId: string;
}

export function renderBrief(input: BriefInput, tracking?: BriefTracking): string {
  const openUrl = tracking
    ? `${tracking.baseUrl}/api/track/open?t=${encodeURIComponent(tracking.tenantKey)}&r=${encodeURIComponent(tracking.runId)}`
    : '';
  const clickUrl = tracking
    ? `${tracking.baseUrl}/api/track/click?t=${encodeURIComponent(tracking.tenantKey)}&k=brief&r=${encodeURIComponent(tracking.runId)}&u=${encodeURIComponent(`${tracking.baseUrl}/dashboard`)}`
    : '';

  const changed = input.findings.length
    ? `<table>
      <thead><tr><th>What changed</th><th class="num">Before</th><th class="num">Now</th></tr></thead>
      <tbody>${input.findings.map(findingRow).join('\n')}</tbody>
    </table>`
    : '<p class="muted">Nothing material changed in this period. That is a result, not a gap.</p>';

  const prices = input.prices.length
    ? `<table>
      <thead><tr><th>Product</th><th class="num">Price</th><th>Source</th></tr></thead>
      <tbody>${input.prices
        .map(
          (row) =>
            `<tr><td>${esc(row.label)}</td><td class="num">${esc(money(row.amount, row.currency))}</td><td class="muted">${esc(row.source)}</td></tr>`,
        )
        .join('\n')}</tbody>
    </table>`
    : '<p class="muted">No prices were captured.</p>';

  const confirm = input.confirm.length
    ? `<ul>${input.confirm
        .map(
          (row) =>
            `<li><strong>${esc(row.label)}</strong> ↔ ${esc(row.competitor)} <span class="muted">(${esc(row.method)}, ${row.confidence.toFixed(2)})</span></li>`,
        )
        .join('\n')}</ul>`
    : '<p class="muted">Nothing needs your confirmation.</p>';

  const unmatched = input.unmatched.length
    ? `<p>${input.unmatched.length} product(s) could not be matched to a competitor page and are not being tracked:</p>
       <ul>${input.unmatched.map((title) => `<li>${esc(title)}</li>`).join('\n')}</ul>`
    : '';

  const failures = input.failures.length
    ? `<h2>Sources unavailable</h2>
       <ul>${input.failures
         .map((row) => `<li><code>${esc(row.url)}</code> - ${esc(row.reason)}</li>`)
         .join('\n')}</ul>
       <p class="muted">These are reported as failures, never as a price of zero.</p>`
    : '';

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(input.tenantName)} - weekly brief</title>
<style>
  :root { color-scheme: light; }
  body { margin:0; padding:32px 20px; font:16px/1.55 -apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif; color:#111; background:#eceae0; }
  main { max-width:760px; margin:0 auto; background:#f3f5e9; border:1px solid #dedccd; border-radius:12px; padding:28px 30px; }
  h1 { font-size:22px; margin:0 0 4px; }
  h2 { font-size:16px; margin:28px 0 8px; text-transform:uppercase; letter-spacing:.04em; color:#4b5563; }
  .sub { color:#6b7280; font-size:13px; margin-bottom:20px; }
  .lead { background:#f4fbd2; border-left:3px solid #7a8f00; padding:14px 16px; border-radius:6px; margin:0 0 8px; }
  table { width:100%; border-collapse:collapse; margin:8px 0 4px; }
  th, td { text-align:left; padding:8px 6px; border-bottom:1px solid #dedccd; vertical-align:top; }
  th { font-size:12px; text-transform:uppercase; letter-spacing:.04em; color:#6b7280; }
  td.num, th.num { text-align:right; font-variant-numeric:tabular-nums; }
  .muted { color:#6b7280; font-size:13px; }
  code { font:13px ui-monospace,SFMono-Regular,Menlo,monospace; background:#f4fbd2; padding:1px 5px; border-radius:4px; }
  footer { margin-top:28px; padding-top:14px; border-top:1px solid #dedccd; color:#9aa0a6; font-size:12px; }
</style>
</head>
<body>
<main>
  <h1>${esc(input.tenantName)}</h1>
  <div class="sub">Weekly competitive brief · ${esc(input.generatedAt)}</div>

  <div class="lead">${esc(input.narrative || 'Nothing material changed this period.')}</div>

  <h2>What changed</h2>
  ${changed}

  ${
    input.strategy
      ? `<h2>What to do next</h2><div class="lead">${esc(input.strategy)}</div>`
      : ''
  }

  <h2>Prices we are tracking</h2>
  ${prices}

  <h2>Needs your confirmation (${input.confirm.length})</h2>
  ${confirm}

  ${unmatched}

  ${failures}

  ${tracking ? `<p style="margin:22px 0 0"><a href="${esc(clickUrl)}" style="display:inline-block;background:#d7f501;color:#070b18;font-weight:600;text-decoration:none;padding:10px 16px;border-radius:8px">Open your dashboard</a></p>` : ''}

  <footer>
    Rule version ${esc(input.ruleVersion)} · ${input.findings.length} finding(s) ·
    narrative generated from findings only, never from a model's own arithmetic.
  </footer>
</main>
${tracking ? `<img src="${esc(openUrl)}" width="1" height="1" alt="" style="border:0;outline:none;display:block">` : ''}
</body>
</html>
`;
}
