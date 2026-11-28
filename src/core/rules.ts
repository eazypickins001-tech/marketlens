/**
 * Deterministic rule engine (ADR-010, layer 2).
 *
 * Input:  facts (price and rank series) that have passed the match gate.
 * Output: structured findings. No LLM, no randomness, no I/O.
 *
 * A finding is only produced for a match that may alert (tier 1-2 auto, or
 * confirmed by a human). Pending and rejected matches are skipped silently.
 */

import { canAlert } from './matching.js';
import type { Finding, MatchedSeries, RankSeries, RulesInput } from '../types.js';

export const RULE_VERSION = '1.0.0';
export const PRICE_THRESHOLD = 0.05;
export const GAP_THRESHOLD = 0.05;
export const RANK_DROP_THRESHOLD = 3;
export const TOP_10 = 10;

const round2 = (n: number): number => Math.round(n * 100) / 100;

const pctChange = (prev: number, next: number): number =>
  prev <= 0 ? 0 : (next - prev) / prev;

const findingKey = (type: string, subjectId: string, capturedAt: string): string =>
  `${type}:${subjectId}:${capturedAt}`;

function make(
  type: string,
  subjectId: string,
  unit: Finding['unit'],
  oldValue: number | null,
  newValue: number | null,
  sourceUrl: string,
  capturedAt: string,
  confidence = 1,
): Finding {
  return {
    id: findingKey(type, subjectId, capturedAt),
    type,
    subjectId,
    oldValue,
    newValue,
    delta: oldValue !== null && newValue !== null ? round2(newValue - oldValue) : null,
    unit,
    sourceUrl,
    confidence,
    ruleVersion: RULE_VERSION,
    capturedAt,
  };
}

function priceFindings(series: MatchedSeries): Finding[] {
  if (!canAlert(series.status)) return [];
  if (series.history.length < 2) return [];

  const prev = series.history[series.history.length - 2];
  const cur = series.history[series.history.length - 1];
  if (!prev || !cur) return [];

  const out: Finding[] = [];
  const change = pctChange(prev.price, cur.price);

  if (prev.inStock && !cur.inStock) {
    out.push(
      make('STOCK_OUT', series.competitorItemId, 'count', null, null, series.sourceUrl, cur.capturedAt),
    );
  }

  if (cur.inStock && change <= -PRICE_THRESHOLD) {
    out.push(
      make('PRICE_DROP', series.competitorItemId, 'price', prev.price, cur.price, series.sourceUrl, cur.capturedAt),
    );
  }

  if (cur.inStock && change >= PRICE_THRESHOLD) {
    out.push(
      make('PRICE_RISE', series.competitorItemId, 'price', prev.price, cur.price, series.sourceUrl, cur.capturedAt),
    );
  }

  // Three consecutive rises.
  if (series.history.length >= 3) {
    const a = series.history[series.history.length - 3];
    const b = series.history[series.history.length - 2];
    const c = series.history[series.history.length - 1];
    if (a && b && c && b.price > a.price && c.price > b.price) {
      out.push(
        make('PRICE_RISES_3', series.competitorItemId, 'price', a.price, c.price, series.sourceUrl, c.capturedAt),
      );
    }
  }

  if (cur.inStock && series.ourPrice > 0 && cur.price > 0) {
    const undercut = (series.ourPrice - cur.price) / series.ourPrice;
    const advantage = (cur.price - series.ourPrice) / cur.price;

    if (undercut >= GAP_THRESHOLD) {
      out.push(
        make('COMPETITOR_UNDERCUTS', series.catalogueItemId, 'price', series.ourPrice, cur.price, series.sourceUrl, cur.capturedAt),
      );
    } else if (advantage >= GAP_THRESHOLD) {
      out.push(
        make('PRICE_ADVANTAGE', series.catalogueItemId, 'price', series.ourPrice, cur.price, series.sourceUrl, cur.capturedAt),
      );
    }
  }

  return out;
}

function rankFindings(series: RankSeries): Finding[] {
  if (series.history.length < 2) return [];

  const prev = series.history[series.history.length - 2];
  const cur = series.history[series.history.length - 1];
  if (!prev || !cur) return [];

  const out: Finding[] = [];
  const drop = cur.position - prev.position;

  if (drop >= RANK_DROP_THRESHOLD) {
    out.push(make('RANK_DROP', series.keyword, 'position', prev.position, cur.position, series.ourUrl, cur.capturedAt));
  }

  if (prev.position <= TOP_10 && cur.position > TOP_10) {
    out.push(make('DROPPED_OUT_OF_TOP_10', series.keyword, 'position', prev.position, cur.position, series.ourUrl, cur.capturedAt));
  }

  for (const competitor of series.competitors ?? []) {
    const cp = competitor.history[competitor.history.length - 2];
    const cc = competitor.history[competitor.history.length - 1];
    if (!cp || !cc) continue;
    // The competitor was below us and is now above us.
    if (cp.position > prev.position && cc.position < cur.position) {
      out.push(make('COMPETITOR_OVERTAKES_US', series.keyword, 'position', prev.position, cur.position, competitor.url, cc.capturedAt));
    }
  }

  return out;
}

/** Run every rule. Output is sorted for stable snapshots. */
export function computeFindings(input: RulesInput): Finding[] {
  const findings: Finding[] = [];
  for (const series of input.matched) findings.push(...priceFindings(series));
  for (const series of input.ranks ?? []) findings.push(...rankFindings(series));

  findings.sort((a, b) => {
    if (a.type !== b.type) return a.type < b.type ? -1 : 1;
    if (a.subjectId !== b.subjectId) return a.subjectId < b.subjectId ? -1 : 1;
    return a.capturedAt < b.capturedAt ? -1 : a.capturedAt > b.capturedAt ? 1 : 0;
  });

  return findings;
}
