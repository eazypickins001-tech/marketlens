/**
 * Strategy memo: the layer that turns opportunity objects into advice.
 *
 * Same discipline as the narrative layer: the model receives objects, not pages,
 * and may only write prose. Every number it emits must already exist in the
 * evidence. Two rejections and the deterministic template is used instead.
 */

import type { Opportunity } from './opportunity.js';
import { standaloneNumbers } from './numbers.js';

export type LlmFn = (prompt: string) => Promise<string>;

export interface StrategyResult {
  text: string;
  source: 'llm' | 'template' | 'none';
  attempts: number;
  rejected: boolean;
  reason?: string;
}

/** Rule constants the memo is allowed to name ("top 3", "top 20"). */
const RULE_CONSTANTS = ['3', '20'];

const fmt = (value: number): string => String(Number(value.toFixed(2)));

export function allowedNumbers(opportunities: Opportunity[]): Set<string> {
  const allowed = new Set<string>(RULE_CONSTANTS);

  const walk = (value: unknown): void => {
    if (typeof value === 'number' && Number.isFinite(value)) {
      allowed.add(fmt(value));
      allowed.add(fmt(Math.abs(value)));
      return;
    }
    if (Array.isArray(value)) {
      value.forEach(walk);
      return;
    }
    if (value && typeof value === 'object') {
      Object.values(value as Record<string, unknown>).forEach(walk);
    }
  };

  for (const opportunity of opportunities) walk(opportunity.evidence);
  return allowed;
}

export function validateStrategy(text: string, opportunities: Opportunity[]): string[] {
  const allowed = allowedNumbers(opportunities);
  return standaloneNumbers(text).filter((token) => !allowed.has(fmt(Number(token))));
}

export function buildStrategyPrompt(opportunities: Opportunity[]): string {
  return [
    'You write a short weekly strategy note for a small shop owner.',
    'Rules, all mandatory:',
    '1. Use ONLY numbers that appear in the OPPORTUNITIES. Never compute, estimate or round.',
    '2. One recommendation per opportunity. Never print ids, codes, bracket tags, or anything like CONTENT_GAP or PRICE_GAP.',
    '3. Five sentences maximum. Plain English. No SEO jargon.',
    '4. For a content gap, say to decide whether the keyword deserves a page. Do not promise rankings.',
    '5. Do not mention thresholds, rule names, or anything not in the evidence.',
    '6. Never put internal codes in the text; the reader is a shop owner, not an engineer.',
    '',
    'OPPORTUNITIES:',
    JSON.stringify(opportunities, null, 2),
  ].join('\n');
}

const ACTION: Record<Opportunity['type'], string> = {
  RANK_GAP: 'Tighten that page with the exact phrase, and link to it from your strongest pages.',
  CONTENT_GAP: 'Decide whether the keyword names a product or a question, then build the page that answers it.',
  UTILITY_PAGE_RANKS: 'Point that result at a shop page, so the click lands somewhere that sells.',
  PRICE_GAP_ABOVE: 'Check the other competitors before matching, and only where the margin allows it.',
  PRICE_GAP_BELOW: 'Test one small increase and watch orders for a week.',
};

/** No internal ids may reach the reader. */
export function stripStrategyCodes(text: string): string {
  return text
    .replace(/\[[A-Z_]+:[^\]]*\]/g, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([.,;:])/g, '$1')
    .trim();
}

export function templateStrategy(opportunities: Opportunity[]): string {
  return stripStrategyCodes(
    opportunities
      .map((opportunity) => `${opportunity.summary} ${ACTION[opportunity.type]}`)
      .join(' '),
  );
}

export async function writeStrategy(
  opportunities: Opportunity[],
  llm: LlmFn,
): Promise<StrategyResult> {
  if (opportunities.length === 0) {
    return { text: '', source: 'none', attempts: 0, rejected: false };
  }

  const prompt = buildStrategyPrompt(opportunities);
  let reason: string | undefined;

  for (let attempt = 1; attempt <= 2; attempt += 1) {
    const output = await llm(prompt);
    const unknown = validateStrategy(output, opportunities);
    if (unknown.length === 0) {
      return { text: stripStrategyCodes(output), source: 'llm', attempts: attempt, rejected: false };
    }
    reason = `unknown numbers: ${unknown.join(', ')}`;
  }

  return {
    text: templateStrategy(opportunities),
    source: 'template',
    attempts: 2,
    rejected: true,
    reason,
  };
}
