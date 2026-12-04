/**
 * Strategy memo: the layer that turns opportunity objects into advice.
 *
 * Same discipline as the narrative layer: the model receives objects, not pages,
 * and may only write prose. Every number it emits must already exist in the
 * evidence. Two rejections and the deterministic template is used instead.
 */

import type { Opportunity } from './opportunity.js';
import { standaloneNumbers } from './numbers.js';
import { topActions } from './playbook.js';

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
    'You are the shop owner\'s trusted pricing ally, writing the opening of a Monday note.',
    'Voice: warm, direct, specific. Like a colleague who has read the numbers and is telling them the truth, not a consultant writing a report.',
    'Rules, all mandatory:',
    '1. Use ONLY numbers that appear in the OPPORTUNITIES. Never compute, estimate or round.',
    '2. Two sentences maximum. Name the single most important action for this week and the reason.',
    '3. Do not list every item. The brief already contains step-by-step actions below your text.',
    '4. Never print ids, codes, bracket tags, or anything like CONTENT_GAP or PRICE_GAP.',
    '5. Plain English. No SEO jargon, and no promises about rankings.',
    '6. Use "you" and "your shop". No hype, no exclamation marks, no corporate voice.',
    '',
    'OPPORTUNITIES:',
    JSON.stringify(opportunities, null, 2),
  ].join('\n');
}


/** No internal ids may reach the reader. */
export function stripStrategyCodes(text: string): string {
  return text
    .replace(/\[[A-Z_]+:[^\]]*\]/g, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([.,;:])/g, '$1')
    .trim();
}

export function templateStrategy(opportunities: Opportunity[]): string {
  const actions = topActions(opportunities);
  if (actions.length === 0) return '';
  return stripStrategyCodes(
    `If you only do one thing this week, ${actions[0]}. I have put the steps below; the rest can wait.`,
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
