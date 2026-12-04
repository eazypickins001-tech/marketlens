/**
 * End-to-end brief.
 *
 *   npm run brief -- examples/catalogue.csv examples/competitors.json
 *
 * catalogue + competitor URLs -> fetch -> extract -> match -> rules -> narrative -> HTML
 *
 * Deliberate behaviour: a failed fetch is reported as a failure, never as a
 * price of zero, and never crashes the run.
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { extractPagePrice } from './core/extract.js';
import { matchCatalogue } from './core/match-all.js';
import { narrate, template, type LlmFn } from './core/narrative.js';
import { extractProductMeta } from './core/product.js';
import { RULE_VERSION, computeFindings } from './core/rules.js';
import { loadFloorMarginPct } from './settings/tenant.js';
import { parseCatalogue } from './ingest/csv.js';
import { createCdpFetcher, isHttpOk } from './providers/browser.js';
import { renderBrief, type BriefConfirmRow, type BriefFailure, type BriefPriceRow } from './render/brief.js';
import { applyDecisions } from './confirm/apply.js';
import { applyLinks, ignoredCatalogueIds, sourcesOf } from './core/link.js';
import { createStore } from './store/index.js';
import { briefSubject, briefText, sendEmail } from './mail.js';
import { findAllOpportunities } from './core/opportunity.js';
import { parseRankJson } from './ingest/ranks.js';
import { parseAiExport } from './ingest/ai-visibility.js';
import { templateStrategy, writeStrategy } from './core/strategy.js';
import { topActions } from './core/playbook.js';
import type { CatalogueItem, CompetitorItem, Finding, MatchedSeries } from './types.js';

interface CompetitorConfig {
  name: string;
  url: string;
  /** Optional explicit identity when the page does not expose it. */
  title?: string;
  brand?: string;
  /** Free text: "Ikeja, Lagos, Nigeria" or "Kigali, Rwanda". */
  location?: string;
}

interface CompetitorsFile {
  tenantName: string;
  /** RankLens project for verified positions. Defaults to the AI project. */
  rankLensProjectId?: string;
  /** The brand to look for in AI answers. Defaults to tenantName. */
  ourBrand?: string;
  /** RankLens AI visibility project to pull answers from, when configured. */
  aiVisibilityProjectId?: string;
  currency: string;
  competitors: CompetitorConfig[];
}

interface Cli {
  cataloguePath: string;
  competitorsPath: string;
  outPath: string;
  statePath: string;
  decisionsPath: string;
  pendingPath: string;
  sourcesPath: string;
  noFetch: boolean;
  tenant?: string;
  email?: string;
}

const BOOLEAN_FLAGS = new Set(['no-fetch']);

function parseCli(argv: string[]): Cli {
  const positional: string[] = [];
  const flags = new Map<string, string | true>();

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index] ?? '';
    if (arg.startsWith('--')) {
      const body = arg.slice(2);
      const eq = body.indexOf('=');
      if (eq >= 0) {
        flags.set(body.slice(0, eq), body.slice(eq + 1));
      } else if (BOOLEAN_FLAGS.has(body)) {
        flags.set(body, true);
      } else {
        const next = argv[index + 1];
        if (next && !next.startsWith('--')) {
          flags.set(body, next);
          index += 1;
        } else {
          flags.set(body, true);
        }
      }
    } else {
      positional.push(arg);
    }
  }

  return {
    cataloguePath: positional[0] ?? 'examples/catalogue.csv',
    competitorsPath: positional[1] ?? 'examples/competitors.json',
    outPath: typeof flags.get('out') === 'string' ? (flags.get('out') as string) : 'data/brief.html',
    statePath: typeof flags.get('state') === 'string' ? (flags.get('state') as string) : 'data/state.json',
    decisionsPath:
      typeof flags.get('decisions') === 'string' ? (flags.get('decisions') as string) : 'data/decisions.json',
    pendingPath: typeof flags.get('pending') === 'string' ? (flags.get('pending') as string) : 'data/pending.json',
    sourcesPath: typeof flags.get('sources') === 'string' ? (flags.get('sources') as string) : 'data/sources.json',
    noFetch:
      flags.get('no-fetch') === true || /^(1|true|yes)$/i.test(process.env.NO_FETCH ?? ''),
    tenant: typeof flags.get('tenant') === 'string' ? (flags.get('tenant') as string) : undefined,
    email: typeof flags.get('email') === 'string' ? (flags.get('email') as string) : process.env.BRIEF_TO,
  };
}

function readJson<T>(path: string): T {
  if (!existsSync(path)) throw new Error(`file not found: ${path}`);
  return JSON.parse(readFileSync(path, 'utf8')) as T;
}

function makeLlm(): LlmFn | null {
  const key = process.env.LLM_API_KEY;
  const model = process.env.LLM_MODEL;
  if (!key || !model) return null;

  const base = (process.env.LLM_BASE_URL ?? 'https://openrouter.ai/api/v1').replace(/\/+$/, '');
  return async (prompt: string): Promise<string> => {
    const response = await fetch(`${base}/chat/completions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, temperature: 0, messages: [{ role: 'user', content: prompt }] }),
    });
    if (!response.ok) throw new Error(`LLM request failed: ${response.status}`);
    const data = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
    return data.choices?.[0]?.message?.content ?? '';
  };
}

async function main(): Promise<void> {
  const cli = parseCli(process.argv.slice(2));
  // Per-tenant runs: the store and every query are scoped by TENANT_KEY.
  if (cli.tenant) process.env.TENANT_KEY = cli.tenant;
  const floorMarginPct = await loadFloorMarginPct(process.env.TENANT_KEY ?? 'default');

  const competitorsFile = readJson<CompetitorsFile>(cli.competitorsPath);
  if (!existsSync(cli.cataloguePath)) throw new Error(`file not found: ${cli.cataloguePath}`);
  const csv = readFileSync(cli.cataloguePath, 'utf8');
  const parsed = parseCatalogue(csv, { defaultCurrency: competitorsFile.currency });

  for (const error of parsed.errors) {
    console.warn(`  catalogue row ${error.row}: ${error.message}`);
  }
  if (parsed.items.length === 0) {
    throw new Error('no usable catalogue rows; fix the CSV and retry');
  }

  const store = await createStore({
    statePath: cli.statePath,
    decisionsPath: cli.decisionsPath,
    pendingPath: cli.pendingPath,
  });

  const now = new Date().toISOString();
  const competitorItems: CompetitorItem[] = [];
  const prices: BriefPriceRow[] = [];
  const failures: BriefFailure[] = [];
  let browserError: string | null = null;

  const fetcher = cli.noFetch
    ? null
    : await createCdpFetcher({
        wsEndpoint: process.env.BROWSER_WS_ENDPOINT ?? 'ws://sockpuppetbrowser:3000',
      }).catch((error: unknown) => {
        browserError = error instanceof Error ? error.message : String(error);
        return null;
      });

  try {
    for (const config of competitorsFile.competitors) {
      const meta = config.title || config.brand ? { title: config.title, brand: config.brand } : undefined;

      if (!fetcher) {
        if (browserError) {
          failures.push({ url: config.url, reason: `browser unavailable: ${browserError}` });
          continue;
        }
        const last = (await store.getSeries(config.url)).at(-1);
        if (!last) {
          failures.push({ url: config.url, reason: 'no stored price and --no-fetch was set' });
          continue;
        }
        competitorItems.push({
          id: config.url,
          competitorId: config.name,
          url: config.url,
          title: meta?.title ?? last.title ?? '',
          brand: meta?.brand ?? last.brand ?? null,
          location: config.location ?? null,
          price: last.price,
          currency: last.currency,
          inStock: last.inStock,
          capturedAt: last.capturedAt,
        });
        prices.push({ label: config.name, amount: last.price, currency: last.currency, source: 'stored', url: config.url });
        continue;
      }

      try {
        const page = await fetcher.fetch(config.url);
        if (!isHttpOk(page.status)) {
          failures.push({ url: config.url, reason: `HTTP ${page.status}` });
          continue;
        }

        const extracted = extractPagePrice({
          html: page.html,
          text: page.text,
          preferredCurrency: competitorsFile.currency,
        });
        if (!extracted) {
          failures.push({ url: config.url, reason: 'no plausible price on the page' });
          continue;
        }

        const fromPage = extractProductMeta(page.html);
        const title = meta?.title ?? fromPage.title ?? '';
        const brand = meta?.brand ?? fromPage.brand ?? null;

        await store.appendPoint(config.url, {
          price: extracted.amount,
          currency: extracted.currency,
          inStock: true,
          capturedAt: now,
          title,
          brand,
        });

        competitorItems.push({
          id: config.url,
          competitorId: config.name,
          url: config.url,
          title,
          brand,
          location: config.location ?? null,
          price: extracted.amount,
          currency: extracted.currency,
          inStock: true,
          capturedAt: now,
        });
        prices.push({
          label: config.name,
          amount: extracted.amount,
          currency: extracted.currency,
          source: extracted.source,
          url: config.url,
        });
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        failures.push({ url: config.url, reason });
      }
    }
  } finally {
    if (fetcher) await fetcher.close();
  }

  const batch = matchCatalogue(parsed.items, competitorItems);
  const decisions = await store.getDecisions();

  // Manual links are human-confirmed pairs the matcher never proposed.
  const linked = applyLinks(decisions, parsed.items, competitorItems, [
    ...batch.matches,
    ...batch.ambiguous,
  ]);
  const linkedCatalogueIds = new Set(linked.map((match) => match.catalogueItemId));
  const ignored = ignoredCatalogueIds(decisions);

  const applied = applyDecisions(
    { ...batch, matches: [...batch.matches, ...linked] },
    decisions,
  );

  // A linked or deliberately ignored row is no longer "untracked".
  const unmatched = batch.unmatched.filter(
    (item) => !linkedCatalogueIds.has(item.id) && !ignored.has(item.id),
  );

  const catalogueById = new Map<string, CatalogueItem>(parsed.items.map((item) => [item.id, item]));
  const competitorById = new Map<string, CompetitorItem>(competitorItems.map((item) => [item.id, item]));

  const series: MatchedSeries[] = [];
  for (const match of applied.matches) {
    const catalogueItem = catalogueById.get(match.catalogueItemId);
    const competitorItem = competitorById.get(match.competitorItemId);
    if (!catalogueItem || !competitorItem) continue;
    const history = await store.getSeries(competitorItem.id);
    if (history.length === 0) continue;
    series.push({
      catalogueItemId: catalogueItem.id,
      competitorItemId: competitorItem.id,
      status: match.status,
      ourPrice: catalogueItem.price,
      currency: catalogueItem.currency,
      sourceUrl: competitorItem.url,
      history,
    });
  }

  const matchByCompetitor = new Map(series.map((entry) => [entry.competitorItemId, entry]));
  const matchByCatalogue = new Map(series.map((entry) => [entry.catalogueItemId, entry]));

  const findings = computeFindings({ now, matched: series }).map((finding: Finding) => {
    const directCompetitor = competitorById.get(finding.subjectId);
    const match =
      matchByCompetitor.get(finding.subjectId) ?? matchByCatalogue.get(finding.subjectId);
    const competitor = directCompetitor ?? (match ? competitorById.get(match.competitorItemId) : undefined);
    const catalogue = match
      ? catalogueById.get(match.catalogueItemId)
      : catalogueById.get(finding.subjectId);
    const productLabel = catalogue?.title ?? competitor?.title ?? finding.subjectId;
    const competitorLocation = competitor?.location ?? null;
    const subjectLabel = competitor
      ? `${productLabel} at ${competitor.competitorId}${
          competitorLocation ? ` (${competitorLocation})` : ''
        }`
      : productLabel;
    return {
      ...finding,
      subjectLabel,
      productLabel,
      competitor: competitor?.competitorId,
      competitorLocation,
    };
  });

  // The price table is for decisions, so show both sides on the same row.
  const pricesWithOurs: BriefPriceRow[] = prices.map((row) => {
    const match = row.url ? matchByCompetitor.get(row.url) : undefined;
    if (!match) return row;
    const catalogue = catalogueById.get(match.catalogueItemId);
    const competitor = competitorById.get(match.competitorItemId);
    return {
      ...row,
      ourLabel: catalogue?.title ?? null,
      ourAmount: catalogue?.price ?? null,
      ourCurrency: catalogue?.currency ?? null,
      ourUrl: catalogue?.url ?? null,
      theirLabel: competitor?.title ?? null,
      competitorLocation: competitor?.location ?? null,
    };
  });

  let narrativeText: string;
  let narrativeSource = 'template';
  if (findings.length === 0) {
    narrativeText = 'Nothing material changed this period.';
  } else {
    const llm = makeLlm();
    if (llm) {
      const result = await narrate(findings, llm).catch(() => null);
      narrativeText = result && result.text ? result.text : template(findings);
      if (result?.source) narrativeSource = result.source;
    } else {
      narrativeText = template(findings);
    }
  }

  // Strategy: deterministic opportunities first, prose second.
  // Rank facts arrive with the SEO sync (Phase C); the price side is live today.
  const priceFacts = series.map((entry) => {
    const latest = entry.history[entry.history.length - 1];
    const catalogueItem = catalogueById.get(entry.catalogueItemId);
    const competitorItem = competitorById.get(entry.competitorItemId);
    return {
      subject: catalogueItem?.title ?? entry.catalogueItemId,
      ourPrice: entry.ourPrice,
      theirPrice: latest?.price ?? 0,
      currency: entry.currency,
      status: entry.status,
      capturedAt: latest?.capturedAt ?? now,
      competitor: competitorItem?.competitorId ?? competitorItem?.title,
      competitorLocation: competitorItem?.location ?? null,
      competitorUrl: competitorItem?.url ?? null,
      ourUrl: catalogueItem?.url ?? null,
      cost: catalogueItem?.cost ?? null,
      floorPct: floorMarginPct,
    };
  });

  const ranksPath = join(dirname(cli.cataloguePath), 'ranks.json');
  const localRanks = () =>
    existsSync(ranksPath) ? parseRankJson(readFileSync(ranksPath, 'utf8')) : [];

  const ranksUrl = process.env.RANKLENS_RANKS_URL?.trim();
  const ranksSecret = process.env.RANKLENS_RANKS_SECRET?.trim();
  const rankProject =
    competitorsFile.rankLensProjectId?.trim() ?? competitorsFile.aiVisibilityProjectId?.trim();
  let rankFacts = localRanks();
  let rankSource = rankFacts.length > 0 ? 'file' : 'none';

  if (ranksUrl && ranksSecret && rankProject) {
    try {
      const response = await fetch(
        `${ranksUrl}?projectId=${encodeURIComponent(rankProject)}`,
        {
          headers: { Authorization: `Bearer ${ranksSecret}` },
          signal: AbortSignal.timeout(15_000),
        },
      );
      if (response.ok) {
        rankFacts = parseRankJson(await response.text());
        rankSource = 'ranklens';
      } else {
        console.error(`ranks       export returned ${response.status}; using the local file`);
      }
    } catch (error) {
      console.error(
        `ranks       export failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  const unconfirmedRanks = rankFacts
    .filter(
      (fact) =>
        fact.verificationState &&
        fact.verificationState !== 'trusted' &&
        fact.positionMin != null &&
        fact.positionMax != null,
    )
    .map((fact) => ({
      keyword: fact.keyword,
      min: fact.positionMin as number,
      max: fact.positionMax as number,
      state: fact.verificationState as string,
    }));

  const withheldRanks = rankFacts.filter(
    (fact) =>
      fact.verificationState &&
      fact.verificationState !== 'trusted' &&
      (fact.positionMin == null || fact.positionMax == null),
  ).length;

  // AI answers: pulled from RankLens when configured, else read from the file
  // the operator dropped next to ranks.json.
  const ourBrand = competitorsFile.ourBrand ?? competitorsFile.tenantName;
  const aiPath = join(dirname(cli.cataloguePath), 'ai-visibility.json');
  const localAi = () =>
    existsSync(aiPath) ? parseAiExport(readFileSync(aiPath, 'utf8'), ourBrand) : [];

  const aiExportUrl = process.env.RANKLENS_EXPORT_URL?.trim();
  const aiExportSecret = process.env.RANKLENS_EXPORT_SECRET?.trim();
  const aiProject = competitorsFile.aiVisibilityProjectId?.trim();
  let aiFacts = localAi();
  let aiSource = aiFacts.length > 0 ? 'file' : 'none';

  if (aiExportUrl && aiExportSecret && aiProject) {
    try {
      const response = await fetch(
        `${aiExportUrl}?projectId=${encodeURIComponent(aiProject)}`,
        {
          headers: { Authorization: `Bearer ${aiExportSecret}` },
          signal: AbortSignal.timeout(15_000),
        },
      );
      if (response.ok) {
        aiFacts = parseAiExport(await response.text(), ourBrand);
        aiSource = 'ranklens';
      } else {
        console.error(`ai          export returned ${response.status}; using the local file`);
      }
    } catch (error) {
      console.error(
        `ai          export failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  const opportunities = findAllOpportunities({ ranks: rankFacts, prices: priceFacts, ai: aiFacts });
  let strategyText = '';
  let strategySource = 'template';
  if (opportunities.length > 0) {
    const llm = makeLlm();
    if (llm) {
      const result = await writeStrategy(opportunities, llm).catch(() => null);
      strategyText = result && result.text ? result.text : templateStrategy(opportunities);
      if (result?.source) strategySource = result.source;
    } else {
      strategyText = templateStrategy(opportunities);
    }
  }

  const confirm: BriefConfirmRow[] = applied.ambiguous.map((match) => ({
    label: catalogueById.get(match.catalogueItemId)?.title ?? match.catalogueItemId,
    competitor: competitorById.get(match.competitorItemId)?.title ?? match.competitorItemId,
    confidence: match.confidence,
    method: match.method,
  }));

  const pending = [
    ...applied.ambiguous.map((match) => ({
      catalogueItemId: match.catalogueItemId,
      competitorItemId: match.competitorItemId,
      label: catalogueById.get(match.catalogueItemId)?.title ?? match.catalogueItemId,
      competitor: competitorById.get(match.competitorItemId)?.title ?? match.competitorItemId,
      tier: match.tier,
      method: match.method,
      confidence: match.confidence,
    })),
    // Unmatched rows are linkable by hand instead of being silently dropped.
    ...unmatched.map((item) => ({
      catalogueItemId: item.id,
      competitorItemId: '',
      label: item.title,
      competitor: '',
      tier: 4,
      method: 'unmatched',
      confidence: 0,
    })),
  ];

  // Tracking only when a public origin is configured. Without it the brief is
  // byte-identical to before, which keeps the renderer tests honest.
  const trackingBase = process.env.PUBLIC_BASE_URL?.trim().replace(/\/+$/, '');
  const tracking = trackingBase
    ? {
        baseUrl: trackingBase,
        tenantKey: process.env.TENANT_KEY ?? 'default',
        runId: `${now}-${process.pid}`,
      }
    : undefined;

  const html = renderBrief({
    tenantName: competitorsFile.tenantName,
    generatedAt: now.slice(0, 10),
    narrative: narrativeText,
    strategy: strategyText,
    findings,
    opportunities,
    prices: pricesWithOurs,
    confirm,
    unmatched: unmatched.map((item) => item.title),
    failures,
    ruleVersion: RULE_VERSION,
    withheldRanks,
    unconfirmedRanks,
  }, tracking);

  mkdirSync(dirname(cli.outPath), { recursive: true });
  writeFileSync(cli.outPath, html, 'utf8');
  mkdirSync(dirname(cli.sourcesPath), { recursive: true });
  writeFileSync(cli.sourcesPath, `${JSON.stringify(sourcesOf(competitorItems), null, 2)}\n`, 'utf8');
  await store.setPending(pending);
  await store.close();

  console.log(`\nfetched     ${competitorItems.length}/${competitorsFile.competitors.length} sources`);
  console.log(`prices      ${prices.map((p) => `${p.label}=${p.amount} ${p.currency} (${p.source})`).join(', ') || 'none'}`);
  console.log(
    `matches     ${applied.counts.auto} active (${applied.confirmed} confirmed by you), ${applied.counts.ambiguous} to confirm, ${unmatched.length} unmatched`,
  );
  console.log(`findings    ${findings.length}`);
  console.log(`ranks       ${rankFacts.length} keyword(s) (${rankSource}, ${withheldRanks} withheld)`);
  console.log(`narrative   ${narrativeSource}`);
  console.log(`strategy    ${opportunities.length} opportunit${opportunities.length === 1 ? 'y' : 'ies'} (${strategySource})`);
  console.log(`failures    ${failures.length}${applied.rejected > 0 ? `, ${applied.rejected} pair(s) previously rejected` : ''}`);
  console.log(`brief       ${cli.outPath}`);
  console.log(
    `store       ${store.kind}${
      store.kind === 'postgres'
        ? ` (tenant ${process.env.TENANT_KEY ?? 'default'})`
        : ` (${cli.statePath})`
    }`,
  );
  if (pending.length > 0) {
    console.log(`pending     ${pending.length} - review with: node dist/src/confirm.js list`);
  }

  // Delivery: the brief is only a product if it arrives.
  if (cli.email) {
    const result = await sendEmail(process.env.RESEND_API_KEY ?? '', {
      to: cli.email,
      from: process.env.BRIEF_MAIL_FROM ?? '',
      subject: briefSubject(findings.length),
      replyTo: process.env.BRIEF_REPLY_TO ?? 'geraldnoria@gmail.com',
      html,
      text: briefText(
        competitorsFile.tenantName,
        findings,
        strategyText,
        trackingBase,
        topActions(opportunities),
        withheldRanks,
        unconfirmedRanks,
      ),
    });

    if (result.ok) {
      console.log(`email       sent to ${cli.email}${result.id ? ` (${result.id})` : ''}`);
    } else {
      console.error(`email       failed: ${result.reason}`);
      process.exitCode = 1;
    }
  }

  // A scheduled run that fetched nothing must not look like a success.
  if (competitorsFile.competitors.length > 0 && competitorItems.length === 0) {
    console.error('all sources failed - marking the run as failed');
    process.exitCode = 1;
  }
}

main().catch((error: unknown) => {
  const detail = error instanceof Error ? (error.stack ?? error.message) : String(error);
  console.error(`FAILED: ${detail || '(no message)'}`);
  process.exitCode = 1;
});
