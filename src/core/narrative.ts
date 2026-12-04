/**
 * Narrative layer (ADR-010, layer 3).
 *
 * The LLM writes prose. It never computes a number.
 * Every number in the output must already exist in the findings; anything else
 * is rejected and, after a second failure, replaced by a deterministic template.
 *
 * Invariant: an empty findings list must produce ZERO llm calls.
 */

import { standaloneNumbers } from './numbers.js';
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

    // Product names such as "Hot 70 4GB" are labels, not claims.
    for (const label of [f.subjectLabel, f.productLabel]) {
      for (const token of label?.match(/\d+(?:\.\d+)?/g) ?? []) {
        allowed.add(fmt(Number(token)));
      }
    }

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
  return standaloneNumbers(withoutCitations);
}

/** Returns the numbers present in the text that were not in the findings. */
export function validate(text: string, findings: Finding[]): string[] {
  const allowed = allowedNumbers(findings);
  return numericTokens(text).filter((token) => !allowed.has(fmt(Number(token))));
}

export function buildPrompt(findings: Finding[]): string {
  const facts = findings.map((f) => {
    const comparison = f.type === 'PRICE_ADVANTAGE' || f.type === 'COMPETITOR_UNDERCUTS';
    return {
      id: f.id,
      type: f.type,
      subject: f.subjectLabel ?? f.subjectId,
      product: f.productLabel ?? f.subjectLabel ?? f.subjectId,
      competitor: f.competitor ?? null,
      location: f.competitorLocation ?? null,
      old: f.oldValue,
      oldLabel: comparison ? 'your price' : 'before',
      new: f.newValue,
      newLabel: comparison ? 'competitor price' : 'after',
      change: f.delta,
      unit: f.unit,
    };
  });

  return [
    'You are the shop owner\'s sharp, friendly pricing ally. You have already looked at the numbers and are writing a short Monday note to them.',
    'Voice: warm, direct and specific, like a trusted colleague who knows retail. Use "you" and "your shop". No corporate voice, no hype, no exclamation marks, no jargon.',
    'Lead with the one thing that matters most. If the news is good, say so plainly. If it needs attention, be candid and practical, not alarmist.',
    'Rules, all mandatory:',
    '1. Use ONLY the numbers listed in FINDINGS. Never compute, estimate or round.',
    '2. Do not invent products, competitors, dates or causes.',
    '3. Cite the finding id in brackets after each claim, e.g. [PRICE_DROP:42:2026-11-01].',
    '4. Three short paragraphs maximum. Plain English.',
    '5. If nothing material is listed, say so in one sentence.',
    '6. When oldLabel is "your price" and newLabel is "competitor price", that is a comparison, not a movement over time. Say "you are at X, they are at Y"; never say the price moved from X to Y.',
    '7. Never say "the system", "the data", "the algorithm" or "we flagged". Speak like a person who looked at the market.',
    '8. Name the competitor in the first sentence, using the competitor field. If location is present, say it naturally, e.g. "Pointek in Ikeja, Lagos". Never open with "the competitor" when a name is available.',
    '9. If more than one competitor appears in FINDINGS, name each one next to its own price. Do not blend them together.',
    '',
    'FINDINGS:',
    JSON.stringify(facts, null, 2),
  ].join('\n');
}

/** Deterministic fallback. Uses only numbers from the findings. */
export function template(findings: Finding[]): string {
  if (findings.length === 0) return '';

  const lines = findings.slice(0, 3).map((f) => {
    const competitor = f.competitor
      ? `${f.competitor}${f.competitorLocation ? ` in ${f.competitorLocation}` : ''}`
      : 'A competitor';
    const product = f.productLabel ? ` on ${f.productLabel}` : '';
    const productName = f.productLabel ?? 'one of your lines';
    switch (f.type) {
      case 'PRICE_DROP':
        return `${competitor} moved ${productName} down to ${f.newValue}, from ${f.oldValue}.`;
      case 'PRICE_RISE':
        return `${competitor} moved ${productName} up to ${f.newValue}, from ${f.oldValue}.`;
      case 'STOCK_OUT':
        return `${competitor} is out of stock${product}. That is a window for you, not a crisis.`;
      case 'PRICE_RISES_3':
        return `${competitor} has now raised the price three checks running${product}, to ${f.newValue}.`;
      case 'COMPETITOR_UNDERCUTS':
        return `Worth a look: ${competitor} is at ${f.newValue}${product}, while you are at ${f.oldValue}. You do not have to match it, but decide deliberately.`;
      case 'PRICE_ADVANTAGE':
        return `Good news: ${competitor} is at ${f.newValue}${product}, while you are at ${f.oldValue}. You are the cheaper option on this one.`;
      case 'RANK_DROP':
        return `Your position${product} slipped from ${f.oldValue} to ${f.newValue}. Not a crisis, but easier to fix now than later.`;
      case 'DROPPED_OUT_OF_TOP_10':
        return `You left the top ${10}${product}, now at ${f.newValue}. That is worth a look while the page still has history behind it.`;
      case 'COMPETITOR_OVERTAKES_US':
        return `A competitor moved above you${product}. Worth understanding which page won and why.`;
      default:
        return `A change worth knowing about${product}: ${f.type}.`;
    }
  });

  const more =
    findings.length > 3
      ? ' There are a few more below, but these are the ones I would put on your desk.'
      : '';
  const first =
    findings.length === 1
      ? ' It is the only thing I would act on this week.'
      : ' Start with the first one; the rest can wait for a quiet hour.';

  return `I had a look at your market this week. ${lines.join(' ')}${more}${first}`;
}

/** Citations are for validation, never for the reader. */
export function stripCitations(text: string): string {
  return text
    .replace(/\s*\[[A-Z_]+:[^\]]*\]/g, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([.,;:])/g, '$1')
    .trim();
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
      return { text: stripCitations(output), source: 'llm', attempts: attempt, rejected: false };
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
