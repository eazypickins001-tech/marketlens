/**
 * Brief renderer. Plain HTML with inline styles, no external assets, so it can
 * be emailed as-is or opened offline.
 *
 * Structure is deliberate: the three actions first, then the detail, because a
 * weekly email is skimmed at 8am and a wall of prose gets ignored.
 */

import { formatMoney } from '../core/format.js';
import type { Opportunity } from '../core/opportunity.js';
import { playbookFor, topActions } from '../core/playbook.js';
import type { Finding } from '../types.js';

export interface BriefPriceRow {
  label: string;
  amount: number;
  currency: string;
  source: string;
  url?: string | null;
  /** The product on your side of the comparison. */
  ourLabel?: string | null;
  ourAmount?: number | null;
  ourCurrency?: string | null;
  ourUrl?: string | null;
  /** The competitor's own product title, when the page exposes one. */
  theirLabel?: string | null;
  competitorLocation?: string | null;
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
  /** Rule-derived opportunities, rendered as step-by-step actions. */
  opportunities: Opportunity[];
  prices: BriefPriceRow[];
  confirm: BriefConfirmRow[];
  unmatched: string[];
  failures: BriefFailure[];
  /** Rank changes withheld because the tracker could not verify them. */
  withheldRanks?: number;
  /** Unconfirmed positions shown as a range. */
  unconfirmedRanks?: Array<{ keyword: string; min: number; max: number; state: string }>;
  ruleVersion: string;
}

const esc = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const num = (value: number): string =>
  new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(value);

const hostOf = (value: string): string => {
  try {
    return new URL(value).hostname.replace(/^www\./, '');
  } catch {
    return value;
  }
};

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

const ACTION_TITLE: Record<Opportunity['type'], (subject: string) => string> = {
  CONTENT_GAP: (subject) => `Build a page for "${subject}"`,
  RANK_GAP: (subject) => `Move up for "${subject}"`,
  UTILITY_PAGE_RANKS: (subject) => `Send "${subject}" to a page that sells`,
  PRICE_GAP_ABOVE: (subject) => `Decide the price of "${subject}"`,
  PRICE_GAP_BELOW: (subject) => `Test a higher price on "${subject}"`,
  AI_ANSWER_GAP: (subject) => `Be in the answer for "${subject}"`,
};

export interface BriefTracking {
  /** Public origin, no trailing slash. */
  baseUrl: string;
  tenantKey: string;
  runId: string;
}

function findingValue(finding: Finding, value: number | null): string {
  if (value === null) return '-';
  if (finding.unit === 'price') return num(value);
  if (finding.unit === 'position') return `#${value}`;
  return String(value);
}

function findingRow(finding: Finding): string {
  const label = FINDING_LABEL[finding.type] ?? finding.type;
  const unit = finding.unit === 'position' ? ' (rank)' : '';
  const source = finding.sourceUrl
    ? ` <a href="${esc(finding.sourceUrl)}">source</a>`
    : '';
  const comparison =
    finding.type === 'PRICE_ADVANTAGE' || finding.type === 'COMPETITOR_UNDERCUTS';
  const oldCell = `${comparison ? '<span class="muted">You</span><br>' : ''}${esc(findingValue(finding, finding.oldValue))}`;
  const newCell = `${comparison ? '<span class="muted">Them</span><br>' : ''}${esc(findingValue(finding, finding.newValue))}`;

  return `<tr>
      <td><strong>${esc(label)}</strong><br><span class="muted">${esc(finding.subjectLabel ?? finding.subjectId)}${unit}${source}</span></td>
      <td class="num">${oldCell}</td>
      <td class="num">${newCell}</td>
    </tr>`;
}

function evidenceFor(opportunity: Opportunity): string {
  const evidence = opportunity.evidence;
  const url = typeof evidence.url === 'string' ? evidence.url : null;

  if (opportunity.type === 'AI_ANSWER_GAP') {
    const answers = Number(evidence.answers ?? 0);
    const competitor =
      typeof evidence.competitor === 'string' ? evidence.competitor : null;
    const engines = typeof evidence.engines === 'string' ? evidence.engines : '';

    return `Evidence: ${answers} answer(s) checked &middot; ${
      competitor ? `${esc(competitor)} named instead &middot; ` : ''
    }missing from ${esc(engines)}`;
  }

  if (
    opportunity.type === 'PRICE_GAP_ABOVE' ||
    opportunity.type === 'PRICE_GAP_BELOW'
  ) {
    const ourPrice = Number(evidence.ourPrice);
    const theirPrice = Number(evidence.theirPrice);
    const currency = String(evidence.currency ?? '');
    const competitor = String(evidence.competitor ?? 'a competitor');
    const competitorLocation =
      typeof evidence.competitorLocation === 'string' ? evidence.competitorLocation : null;
    const competitorUrl = typeof evidence.competitorUrl === 'string' ? evidence.competitorUrl : null;
    const ourUrl = typeof evidence.ourUrl === 'string' ? evidence.ourUrl : null;

    const you = ourUrl
      ? `you <a href="${esc(ourUrl)}">${esc(formatMoney(ourPrice, currency))}</a>`
      : `you ${esc(formatMoney(ourPrice, currency))}`;
    const themLabel = competitorLocation ? `${competitor} in ${competitorLocation}` : competitor;
    const them = competitorUrl
      ? `<a href="${esc(competitorUrl)}">${esc(themLabel)}</a> ${esc(formatMoney(theirPrice, currency))}`
      : `${esc(themLabel)} ${esc(formatMoney(theirPrice, currency))}`;

    const margin =
      typeof evidence.marginPct === 'number'
        ? ` &middot; margin at their price ${evidence.marginPct}%${
            typeof evidence.floorPct === 'number'
              ? ` (${evidence.marginSafe === 0 ? 'below' : 'above'} your ${evidence.floorPct}% floor)`
              : ''
          }`
        : '';

    return `Evidence: ${you} &middot; ${them}${margin}`;
  }

  const volume = evidence.volume === undefined ? null : Number(evidence.volume);
  const position =
    evidence.position === undefined || evidence.position === null
      ? null
      : Number(evidence.position);  const positionText =
    position === null
      ? 'you do not appear in the top 20'
      : `you are at #${position}`;
  const estimate =
    typeof evidence.estimatedClicks === 'number'
      ? ` &middot; estimate: about ${evidence.estimatedClicks} clicks a month go to the pages above you`
      : '';
  const page = url ? ` &middot; <a href="${esc(url)}">your page</a>` : '';

  return `Evidence: ${volume === null ? 'search volume unknown' : `${num(volume)} searches a month`} &middot; ${positionText}${page}${estimate}`;
}

function actionCard(opportunity: Opportunity, tracking?: BriefTracking): string {
  const playbook = playbookFor(opportunity);
  const title = ACTION_TITLE[opportunity.type](opportunity.subject);
  const doit = tracking
    ? `${tracking.baseUrl}/api/track/click?t=${encodeURIComponent(tracking.tenantKey)}&k=doit&r=${encodeURIComponent(tracking.runId)}&u=${encodeURIComponent(`${tracking.baseUrl}/#managed`)}`
    : null;

  return `<div class="action">
    <div class="pill">${esc(playbook.label)}</div>
    <h3>${esc(title)}</h3>
    <p class="why">${esc(playbook.why)}</p>
    <ol>${playbook.steps.map((step) => `<li>${esc(step)}</li>`).join('')}</ol>
    <p class="muted">${evidenceFor(opportunity)}</p>
    <p class="meta">${esc(playbook.effort)} &middot; recheck in ${playbook.recheckDays} days${
      doit ? ` &middot; <a href="${esc(doit)}">Do this for me</a>` : ''
    }</p>
  </div>`;
}

function priceRow(row: BriefPriceRow): string {
  const currency = row.ourCurrency ?? row.currency;
  const ourAmount = row.ourAmount ?? null;
  const compare = ourAmount !== null && ourAmount > 0 && currency === row.currency;

  const name = row.ourLabel ?? row.theirLabel ?? row.label;
  const nameHtml = row.ourUrl
    ? `<a href="${esc(row.ourUrl)}" target="_blank" rel="noreferrer">${esc(name)}</a>`
    : esc(name);
  const where = row.competitorLocation ? ` &middot; ${esc(row.competitorLocation)}` : '';
  const context = row.theirLabel && row.theirLabel !== name
    ? `${esc(row.label)}${where} &middot; ${esc(row.theirLabel)}`
    : `${esc(row.label)}${where}`;

  const you = ourAmount === null
    ? '<span class="muted">Not linked</span>'
    : row.ourUrl
      ? `<a href="${esc(row.ourUrl)}" target="_blank" rel="noreferrer">${esc(formatMoney(ourAmount, currency))}</a>`
      : esc(formatMoney(ourAmount, currency));

  const them = row.url
    ? `<a href="${esc(row.url)}" target="_blank" rel="noreferrer" title="Read via ${esc(row.source)}">${esc(formatMoney(row.amount, row.currency))}</a><br><span class="muted host">${esc(hostOf(row.url))}</span>`
    : `${esc(formatMoney(row.amount, row.currency))} <span class="muted">${esc(row.source)}</span>`;

  let gap = '<span class="muted">No match yet</span>';
  if (compare && ourAmount !== null) {
    const difference = ourAmount - row.amount;
    const pct = row.amount > 0 ? (Math.abs(difference) / row.amount) * 100 : 0;
    if (difference === 0) {
      gap = '<span class="gap same">Same price</span>';
    } else if (difference < 0) {
      gap = `<span class="gap good">You're ${esc(formatMoney(Math.abs(difference), currency))} lower<br><span class="muted">(${pct.toFixed(1)}%)</span></span>`;
    } else {
      gap = `<span class="gap bad">You're ${esc(formatMoney(difference, currency))} higher<br><span class="muted">(${pct.toFixed(1)}%)</span></span>`;
    }
  }

  return `<tr>
      <td><strong>${nameHtml}</strong><br><span class="muted">vs ${context}</span></td>
      <td class="num">${you}</td>
      <td class="num">${them}</td>
      <td class="num">${gap}</td>
    </tr>`;
}

export function renderBrief(input: BriefInput, tracking?: BriefTracking): string {
  const track = (kind: string, target: string): string =>
    tracking
      ? `${tracking.baseUrl}/api/track/click?t=${encodeURIComponent(tracking.tenantKey)}&k=${kind}&r=${encodeURIComponent(tracking.runId)}&u=${encodeURIComponent(target)}`
      : target;

  const openUrl = tracking
    ? `${tracking.baseUrl}/api/track/open?t=${encodeURIComponent(tracking.tenantKey)}&r=${encodeURIComponent(tracking.runId)}`
    : '';
  const dashboardUrl = track('brief', `${tracking?.baseUrl ?? ''}/dashboard`);

  const changed = input.findings.length
    ? `<table>
      <thead><tr><th>What changed</th><th class="num">Before</th><th class="num">Now</th></tr></thead>
      <tbody>${input.findings.map(findingRow).join('\n')}</tbody>
    </table>`
    : '<p class="muted">Nothing material changed in this period. That is a result, not a gap.</p>';

  const prices = input.prices.length
    ? `<table class="prices">
      <thead><tr><th>Product</th><th class="num">Your price</th><th class="num">Competitor</th><th class="num">Gap</th></tr></thead>
      <tbody>${input.prices.map(priceRow).join('\n')}</tbody>
    </table>
    <p class="muted">The gap compares your price with the competitor's on the same row. Green means you are cheaper; red means they are. "No match yet" means the page is watched but not linked to one of your products.</p>`
    : '<p class="muted">No prices were captured.</p>';

  const confirm = input.confirm.length
    ? `<ul>${input.confirm
        .map(
          (row) =>
            `<li><strong>${esc(row.label)}</strong> &middot; ${esc(row.competitor)} <span class="muted">(${esc(row.method)}, ${row.confidence.toFixed(2)})</span></li>`,
        )
        .join('\n')}</ul>
       ${tracking ? `<p><a href="${esc(track('confirm', `${tracking.baseUrl}/confirm`))}">Review the queue</a>. Until a match is confirmed, its numbers stay out of next week's brief.</p>` : ''}`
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

  const top = topActions(input.opportunities);
  const topList = top.length
    ? `<h2>Do this first</h2>
       <ol class="top">${top.map((item) => `<li>${esc(item)}</li>`).join('')}</ol>`
    : '';

  const actions = input.opportunities.length
    ? `<h2>What to do, in order</h2>
       ${input.opportunities.map((opportunity) => actionCard(opportunity, tracking)).join('\n')}`
    : '';

  const dfy = `<div class="cta">
    <p><strong>Too busy to do these yourself?</strong> We can add your catalogue, confirm the matches and work through the first actions with you. One setup fee, then your normal plan.</p>
    <p><a class="btn" href="${esc(track('dfy', `${tracking?.baseUrl ?? ''}/#managed`))}">Ask about done-for-you</a></p>
    <p class="muted">Or reply to this email with the item you want done.</p>
  </div>`;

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
  h3 { font-size:16px; margin:2px 0 6px; }
  .sub { color:#6b7280; font-size:13px; margin-bottom:20px; }
  .lead { background:#f4fbd2; border-left:3px solid #7a8f00; padding:14px 16px; border-radius:6px; margin:0 0 8px; }
  table { width:100%; border-collapse:collapse; margin:8px 0 4px; }
  th, td { text-align:left; padding:8px 6px; border-bottom:1px solid #dedccd; vertical-align:top; }
  th { font-size:12px; text-transform:uppercase; letter-spacing:.04em; color:#6b7280; }
  td.num, th.num { text-align:right; font-variant-numeric:tabular-nums; }
  .muted { color:#6b7280; font-size:13px; }
  .gap { font-weight:600; }
  .gap.good { color:#166534; }
  .gap.bad { color:#b91c1c; }
  .gap.same { color:#4b5563; }
  table.prices td:first-child { width:42%; }
  table.prices .host { font-size:11px; }
  .meta { color:#4b5563; font-size:13px; margin:6px 0 0; }
  a { color:#4e5c00; }
  code { font:13px ui-monospace,SFMono-Regular,Menlo,monospace; background:#f4fbd2; padding:1px 5px; border-radius:4px; }
  ol.top { margin:6px 0 0 18px; padding:0; }
  ol.top li { margin:4px 0; font-weight:600; }
  .action { border:1px solid #dedccd; border-radius:10px; padding:14px 16px; margin:10px 0; background:#fbfcf3; }
  .action ol { margin:8px 0 6px 18px; padding:0; }
  .action ol li { margin:5px 0; }
  .pill { display:inline-block; font-size:11px; font-weight:700; letter-spacing:.05em; text-transform:uppercase; color:#3f4a00; background:#e3ef9b; border-radius:999px; padding:2px 8px; }
  .why { margin:6px 0 0; }
  .cta { border:1px solid #dedccd; border-radius:10px; padding:16px; margin:22px 0 0; background:#fffdf0; }
  .btn { display:inline-block; background:#d7f501; color:#070b18; font-weight:700; text-decoration:none; padding:10px 16px; border-radius:8px; }
  footer { margin-top:28px; padding-top:14px; border-top:1px solid #dedccd; color:#9aa0a6; font-size:12px; }
  @media (max-width: 520px) {
    body { padding:16px 10px; }
    main { padding:20px 16px; }
    h1 { font-size:20px; }
    th, td { padding:6px 4px; }
    table.prices { font-size:13px; }
    table.prices .host { display:none; }
  }
</style>
</head>
<body>
<main>
  <h1>${esc(input.tenantName)}</h1>
  <div class="sub">Your Monday check-in &middot; ${esc(input.generatedAt)}</div>

  <div class="lead">${esc(input.narrative || 'Nothing material changed this period.')}</div>

  ${topList}

  ${
    input.withheldRanks && input.withheldRanks > 0
      ? `<p class="muted">${input.withheldRanks} keyword change(s) could not be verified and are not included in this brief.</p>`
      : ''
  }

  ${
    input.unconfirmedRanks && input.unconfirmedRanks.length > 0
      ? `<h2>Unconfirmed rankings</h2><ul>${input.unconfirmedRanks
          .map(
            (row) =>
              `<li><strong>${esc(row.keyword)}</strong> &middot; between #${row.min} and #${row.max} <span class="muted">(${esc(row.state)})</span></li>`,
          )
          .join('')}</ul><p class="muted">These moves wait for the next check or Search Console confirmation. They are not in your alerts.</p>`
      : ''
  }

  ${
    input.strategy
      ? `<h2>The short version</h2><div class="lead">${esc(input.strategy)}</div>`
      : ''
  }

  ${actions}

  <h2>What I found this week</h2>
  ${changed}

  <h2>Your prices next to theirs</h2>
  ${prices}

  <h2>Needs your confirmation (${input.confirm.length})</h2>
  ${confirm}

  ${unmatched}

  ${failures}

  ${dfy}

  ${tracking ? `<p style="margin:18px 0 0"><a href="${esc(dashboardUrl)}">Open your dashboard</a></p>` : ''}

  <footer>
    Rule version ${esc(input.ruleVersion)} &middot; ${input.findings.length} finding(s) &middot;
    figures come from stored observations; the wording is checked against them, never the other way round.
  </footer>
</main>
${tracking ? `<img src="${esc(openUrl)}" width="1" height="1" alt="" style="border:0;outline:none;display:block">` : ''}
</body>
</html>
`;
}
