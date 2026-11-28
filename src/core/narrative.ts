/**
 * Narrative layer (ADR-010, layer 3).
 *
 * The LLM writes prose. It never computes a number.
 * Every number in the output must already exist in the findings; anything else
 * is rejected and, after a second failure, replaced by a deterministic template.
 *
 * Invariant: an empty findings list must produce ZERO llm calls.
 */

import type { Finding } from '../types.js';

export const PROMPT_VERSION = 'narrative-1.0.0';

/** Injected so tests can assert on call counts and content. */
export type LlmFn = (prompt: string) => Promise<string>;

export interface NarrativeResult {
  text: string;
  source: 'llm' | 'template' | 'none';
  attempts: number;
  rejected: boolean;
  reason?: string;
}

const round1 = (n: number): number => Math.round(n * 10) / 10;
const fmt = (n: number): string => String(Number(n.toFixed(2)));

/** Every number the narrator is permitted to write. */
export function allowedNumbers(findings: Finding[]): Set<string> {
  const allowed = new Set<string>();

  const add = (value: number | null | undefined): void => {
    if (value === null || value === undefined || !Number.isFinite(value)) return;
    allowed.add(fmt(value));
    allowed.add(fmt(Math.abs(value)));
    allowed.add(fmt(round1(value)));
    allowed.add(fmt(round1(Math.abs(value))));
    allowed.add(fmt(Math.round(value)));
  };

  for (const f of findings) {
    add(f.oldValue);
    add(f.newValue);
    add(f.delta);

    if (f.oldValue !== null && f.newValue !== null && f.oldValue !== 0) {
      const pct = (Math.abs(f.newValue - f.oldValue) / f.oldValue) * 100;
      allowed.add(fmt(round1(pct)));
      allowed.add(fmt(Math.round(pct)));
    }

    add(f.confidence * 100);
  }

  return allowed;
}

function numericTokens(text: string): string[] {
  // Citations such as [PRICE_DROP:42:2026-11-01] are references, not claims.
  // Strip them before extracting numbers, or every valid citation fails.
  const withoutCitations = text.replace(/\[[^\]]*\]/g, ' ');
  const matches = withoutCitations.match(/\d[\d,]*(?:\.\d+)?/g) ?? [];
  return matches.map((token) => token.replace(/,/g, ''));
}

/** Returns the numbers present in the text that were not in the findings. */
export function validate(text: string, findings: Finding[]): string[] {
  const allowed = allowedNumbers(findings);
  return numericTokens(text).filter((token) => !allowed.has(fmt(Number(token))));
}

export function buildPrompt(findings: Finding[]): string {
  const facts = findings.map((f) => ({
    id: f.id,
    type: f.type,
    subject: f.subjectId,
    old: f.oldValue,
    new: f.newValue,
    change: f.delta,
    unit: f.unit,
  }));

  return [
    'You write a short weekly competitive brief for the owner of a small online shop.',
    'Rules, all mandatory:',
    '1. Use ONLY the numbers listed in FINDINGS. Never compute, estimate or round.',
    '2. Do not invent products, competitors, dates or causes.',
    '3. Cite the finding id in brackets after each claim, e.g. [PRICE_DROP:42:2026-11-01].',
    '4. Three short paragraphs maximum. Plain English. No jargon.',
    '5. If nothing material is listed, say so in one sentence.',
    '',
    'FINDINGS:',
    JSON.stringify(facts, null, 2),
  ].join('\n');
}

/** Deterministic fallback. Uses only numbers from the findings. */
export function template(findings: Finding[]): string {
  if (findings.length === 0) return '';

  const lines = findings.slice(0, 8).map((f) => {
    switch (f.type) {
      case 'PRICE_DROP':
        return `A competitor now charges ${f.newValue} (was ${f.oldValue}).`;
      case 'PRICE_RISE':
        return `A competitor raised their price to ${f.newValue} (was ${f.oldValue}).`;
      case 'STOCK_OUT':
        return 'A competitor is out of stock on a product you sell.';
      case 'PRICE_RISES_3':
        return `A competitor has raised prices for three checks in a row, now ${f.newValue}.`;
      case 'COMPETITOR_UNDERCUTS':
        return `A competitor is selling below your price: theirs ${f.newValue}, yours ${f.oldValue}.`;
      case 'PRICE_ADVANTAGE':
        return `You are priced below a competitor: yours ${f.oldValue}, theirs ${f.newValue}.`;
      case 'RANK_DROP':
        return `Your position for "${f.subjectId}" fell from ${f.oldValue} to ${f.newValue}.`;
      case 'DROPPED_OUT_OF_TOP_10':
        return `You left the top ${10} for "${f.subjectId}", now at ${f.newValue}.`;
      case 'COMPETITOR_OVERTAKES_US':
        return `A competitor moved above you for "${f.subjectId}".`;
      default:
        return `Change detected: ${f.type}.`;
    }
  });

  return lines.join(' ');
}

export async function narrate(findings: Finding[], llm: LlmFn): Promise<NarrativeResult> {
  if (findings.length === 0) {
    return { text: '', source: 'none', attempts: 0, rejected: false };
  }

  const prompt = buildPrompt(findings);
  let reason: string | undefined;

  for (let attempt = 1; attempt <= 2; attempt += 1) {
    const output = await llm(prompt);
    const unknown = validate(output, findings);
    if (unknown.length === 0) {
      return { text: output.trim(), source: 'llm', attempts: attempt, rejected: false };
    }
    reason = `unknown numbers: ${unknown.join(', ')}`;
  }

  return {
    text: template(findings),
    source: 'template',
    attempts: 2,
    rejected: true,
    reason,
  };
}
