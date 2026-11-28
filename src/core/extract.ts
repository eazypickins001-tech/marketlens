/**
 * Page-level price extraction (deterministic, ADR-010).
 *
 * Order of preference, cheapest and most reliable first:
 *   1. <meta property="product:price:amount"> + currency
 *   2. schema.org JSON-LD offers
 *   3. currency-anchored scan of the visible text
 *
 * Nothing here uses an LLM. A price either comes from markup or from a
 * deterministic pattern, and it is always traceable to a source.
 */

import { extractPrices, normalizeCurrency, parseAmount, pickPrice } from './price.js';

export interface PriceExtract {
  amount: number;
  currency: string;
  source: 'meta' | 'json-ld' | 'text';
  raw: string;
}

export interface PageInput {
  html: string;
  /** Visible text if already extracted; otherwise derived from html. */
  text?: string;
  preferredCurrency?: string;
}

/** No retail product in these markets costs under 500 RWF, so "RF 433MHz" is not a price. */
const CURRENCY_MIN: Record<string, number> = {
  RWF: 500,
  KES: 20,
  TZS: 500,
  UGX: 500,
  NGN: 100,
  GHS: 1,
  ZAR: 5,
};

export function isPlausibleForCurrency(currency: string, amount: number): boolean {
  const min = CURRENCY_MIN[currency] ?? 1;
  return amount >= min && amount <= 500_000_000;
}

export function extractPagePrice(page: PageInput): PriceExtract | null {
  const meta = metaPrice(page.html);
  if (meta) return { ...meta, source: 'meta' };

  const structured = jsonLdPrice(page.html);
  if (structured) return { ...structured, source: 'json-ld' };

  const text = page.text ?? stripHtml(page.html);
  const candidates = extractPrices(text).filter((match) => isPlausibleForCurrency(match.currency, match.amount));
  const picked = pickPrice(candidates, page.preferredCurrency);
  if (!picked) return null;

  return { amount: picked.amount, currency: picked.currency, source: 'text', raw: picked.raw };
}

// ---------------------------------------------------------------- meta tags

interface MetaTag {
  key: string;
  content: string;
}

export function metaTags(html: string): MetaTag[] {
  const tags: MetaTag[] = [];
  for (const match of html.matchAll(/<meta\b[^>]*>/gi)) {
    const tag = match[0];
    const key = attr(tag, 'property') ?? attr(tag, 'name') ?? attr(tag, 'itemprop');
    const content = attr(tag, 'content');
    if (key && content) tags.push({ key, content });
  }
  return tags;
}

function attr(tag: string, name: string): string | null {
  const re = new RegExp(`${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s"'>]+))`, 'i');
  const match = re.exec(tag);
  if (!match) return null;
  const value = match[2] ?? match[3] ?? match[4] ?? '';
  return value.trim();
}

function metaPrice(html: string): { amount: number; currency: string; raw: string } | null {
  const tags = metaTags(html);

  const amountTag = tags.find((tag) => /price(:amount)?$|^price$/i.test(tag.key) && parseAmount(tag.content) !== null);
  if (!amountTag) return null;

  const amount = parseAmount(amountTag.content);
  if (amount === null) return null;

  const currencyTag = tags.find((tag) => /price:currency$|^pricecurrency$/i.test(tag.key));
  const currency = currencyTag ? normalizeCurrency(currencyTag.content) : '';
  if (!currency) return null;

  return { amount, currency, raw: `${amountTag.content} ${currencyTag?.content ?? ''}`.trim() };
}

// ---------------------------------------------------------------- JSON-LD

export function jsonLdBlocks(html: string): string[] {
  const blocks: string[] = [];
  const re = /<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  for (const match of html.matchAll(re)) {
    if (match[1]) blocks.push(match[1]);
  }
  return blocks;
}

function jsonLdPrice(html: string): { amount: number; currency: string; raw: string } | null {
  for (const block of jsonLdBlocks(html)) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(block);
    } catch {
      continue; // malformed LD is common; skip it, never throw
    }
    const found = walkForPrice(parsed, 0);
    if (found) return found;
  }
  return null;
}

function walkForPrice(node: unknown, depth: number): { amount: number; currency: string; raw: string } | null {
  if (!node || typeof node !== 'object' || depth > 8) return null;

  if (Array.isArray(node)) {
    for (const child of node) {
      const found = walkForPrice(child, depth + 1);
      if (found) return found;
    }
    return null;
  }

  const object = node as Record<string, unknown>;
  const direct = readPrice(object);
  if (direct) return direct;

  for (const key of ['offers', 'priceSpecification', '@graph', 'mainEntity', 'itemListElement']) {
    if (key in object) {
      const found = walkForPrice(object[key], depth + 1);
      if (found) return found;
    }
  }
  return null;
}

function readPrice(object: Record<string, unknown>): { amount: number; currency: string; raw: string } | null {
  const rawPrice = object['price'];
  if (rawPrice === undefined || rawPrice === null) return null;

  const amount = typeof rawPrice === 'number' ? rawPrice : parseAmount(String(rawPrice));
  if (amount === null) return null;

  const rawCurrency = object['priceCurrency'] ?? object['currency'];
  const currency = rawCurrency === undefined ? '' : normalizeCurrency(String(rawCurrency));
  if (!currency) return null;

  return { amount, currency, raw: `${rawPrice} ${rawCurrency}` };
}

// ---------------------------------------------------------------- text

export function stripHtml(html: string): string {
  return html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}
