/**
 * Currency-anchored price extraction (deterministic, ADR-010).
 *
 * Observed formats in the target market:
 *   5,000 Rwf   ·   RWF 15,000   ·   FRW1,200.50   ·   From 5,000 Rwf
 *   1.200,50 €  ·   ₦45,000      ·   KSh 2,500
 *
 * Only numbers adjacent to a currency token are returned. A bare "5,000" is
 * ambiguous (could be quantity, model number or price), so it is not a price
 * unless a caller explicitly opts in with allowBare.
 */

export interface PriceMatch {
  amount: number;
  currency: string;
  raw: string;
  index: number;
}

const CURRENCY_ALIASES: Record<string, string> = {
  FRW: 'RWF',
  RWF: 'RWF',
  // "RF" is how many Rwandan storefronts print the franc ("35,000 RF").
  RF: 'RWF',
  KSH: 'KES',
  KES: 'KES',
  TSH: 'TZS',
  TZS: 'TZS',
  UGX: 'UGX',
  NGN: 'NGN',
  GHS: 'GHS',
  ZAR: 'ZAR',
  USD: 'USD',
  EUR: 'EUR',
  GBP: 'GBP',
  $: 'USD',
  '€': 'EUR',
  '£': 'GBP',
  '₦': 'NGN',
  '₵': 'GHS',
};

const NUM = String.raw`\d[\d.,]{0,15}`;
const CUR = String.raw`RWF|FRW|KES|KSH|TZS|TSH|UGX|NGN|GHS|ZAR|USD|EUR|GBP|RF|₦|₵|€|£|\$`;

/**
 * Parse a numeric string into a number, handling both thousands conventions.
 *   "5,000"      -> 5000        "1.200,50" -> 1200.5
 *   "1,234,567"  -> 1234567     "12,50"    -> 12.5
 */
export function parseAmount(raw: string): number | null {
  let value = raw.replace(/[^\d.,]/g, '').trim();
  if (value.length === 0) return null;

  const lastDot = value.lastIndexOf('.');
  const lastComma = value.lastIndexOf(',');

  if (lastDot >= 0 && lastComma >= 0) {
    // Both present: whichever comes last is the decimal separator.
    if (lastDot > lastComma) {
      value = value.replace(/,/g, '');
    } else {
      value = value.replace(/\./g, '').replace(/,/g, '.');
    }
  } else if (lastDot >= 0 || lastComma >= 0) {
    const separator = lastDot >= 0 ? '.' : ',';
    const parts = value.split(separator);
    const last = parts[parts.length - 1] ?? '';
    if (parts.length > 1 && last.length === 3) {
      // Looks like thousands grouping: 5,000 / 1.234.567
      value = parts.join('');
    } else if (parts.length === 2) {
      value = `${parts[0]}.${parts[1]}`;
    } else {
      value = parts.join('');
    }
  }

  const amount = Number(value);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  return amount;
}

export function normalizeCurrency(token: string): string {
  const key = token.trim().toUpperCase();
  return CURRENCY_ALIASES[key] ?? key;
}

/** Every currency-anchored price in the text, in document order. */
export function extractPrices(text: string): PriceMatch[] {
  const found: PriceMatch[] = [];

  const suffix = new RegExp(`(${NUM})\\s*(${CUR})`, 'gi');
  const prefix = new RegExp(`(${CUR})\\s*(${NUM})`, 'gi');

  for (const match of text.matchAll(suffix)) {
    const amount = parseAmount(match[1] ?? '');
    if (amount === null) continue;
    found.push({
      amount,
      currency: normalizeCurrency(match[2] ?? ''),
      raw: match[0],
      index: match.index ?? 0,
    });
  }

  for (const match of text.matchAll(prefix)) {
    const amount = parseAmount(match[2] ?? '');
    if (amount === null) continue;
    found.push({
      amount,
      currency: normalizeCurrency(match[1] ?? ''),
      raw: match[0],
      index: match.index ?? 0,
    });
  }

  return dedupe(found);
}

function dedupe(matches: PriceMatch[]): PriceMatch[] {
  const seen = new Set<string>();
  const out: PriceMatch[] = [];
  for (const match of matches.sort((a, b) => a.index - b.index)) {
    const key = `${match.index}:${match.amount}:${match.currency}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(match);
  }
  return out;
}

/**
 * Choose one price from a page. Deterministic: the first match in the
 * preferred currency, else the first match overall.
 */
export function pickPrice(matches: PriceMatch[], preferredCurrency?: string): PriceMatch | null {
  if (matches.length === 0) return null;
  if (!preferredCurrency) return matches[0] ?? null;
  const wanted = preferredCurrency.toUpperCase();
  return matches.find((match) => match.currency === wanted) ?? matches[0] ?? null;
}

/** True when the amount is plausible for a retail product (filters model numbers). */
export function isPlausiblePrice(amount: number, min = 100, max = 100_000_000): boolean {
  return amount >= min && amount <= max;
}
