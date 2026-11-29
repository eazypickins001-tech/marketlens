/**
 * Deterministic text and pack-size normalisation.
 * No I/O, no randomness, no LLM. Every function here must be pure (ADR-010).
 */

const PROMO_TOKENS = new Set([
  'sale',
  'new',
  'hot',
  'offer',
  'deal',
  'deals',
  'discount',
  'free',
  'shipping',
  'promo',
  'bestseller',
  'best',
  'seller',
  'clearance',
  'limited',
  'original',
  'genuine',
  'imported',
  'official',
]);

const STOPWORDS = new Set(['the', 'a', 'an', 'of', 'for', 'and', 'with', 'in', 'on', 'to']);

const UNIT_ALIASES: Record<string, string> = {
  l: 'l',
  lt: 'l',
  ltr: 'l',
  litre: 'l',
  litres: 'l',
  liter: 'l',
  liters: 'l',
  ml: 'ml',
  mls: 'ml',
  g: 'g',
  gr: 'g',
  gram: 'g',
  grams: 'g',
  kg: 'kg',
  kgs: 'kg',
  mg: 'mg',
  pcs: 'pcs',
  pc: 'pcs',
  piece: 'pcs',
  pieces: 'pcs',
  pack: 'pcs',
};

const TO_BASE: Record<string, number> = { ml: 1, l: 1000, g: 1, kg: 1000, mg: 0.001, pcs: 1 };

export interface PackSize {
  count: number;
  amount: number;
  unit: string;
}

/**
 * Lowercase, strip accents, separators and punctuation, collapse whitespace.
 * Decimal points survive so "1.5l" is not destroyed.
 */
export function normalizeText(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[-/%]/g, ' ')
    .replace(/(?<!\d)\.(?!\d)/g, ' ')
    .replace(/[^\p{L}\p{N}.\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Canonicalise single pack units so "1kg" and "1000 g" produce identical text.
 * Multi-packs keep their "2 x" prefix, so "2 x 5kg" stays distinct from "10kg".
 */
function canonicalUnits(text: string): string {
  return text.replace(
    /(\d+(?:\.\d+)?)(kg|g|mg|ml|l)\b/g,
    (_match, raw: string, unit: string) => {
      const value = Number(raw);
      if (!Number.isFinite(value)) return _match;
      const base = unit === 'kg' ? value * 1000 : unit === 'l' ? value * 1000 : unit === 'mg' ? value / 1000 : value;
      const target = unit === 'ml' || unit === 'l' ? 'ml' : 'g';
      return `${Number(base.toFixed(3))}${target}`;
    },
  );
}

/**
 * Normalised title used for exact (tier 2) comparison.
 * Removes promo noise and percentages, and unifies "500 ml" with "500ml".
 */
export function normalizeTitle(input: string): string {
  const withoutPercent = input.replace(/-?\d+(?:[.,]\d+)?\s*%/g, ' ');
  const text = canonicalUnits(
    normalizeText(withoutPercent).replace(
      /(\d)\s+(ml|l|lt|g|kg|mg|pcs|pc|piece|pieces|pack)\b/g,
      '$1$2',
    ),
  );

  return text
    .split(' ')
    .filter((token) => token.length > 0)
    .filter((token) => /[\p{L}\p{N}]/u.test(token))
    .filter((token) => !PROMO_TOKENS.has(token))
    .join(' ')
    .trim();
}

/** Extract a pack size such as "2 x 500ml", "1kg" or "12 pcs". */
export function extractPackSize(input: string): PackSize | null {
  const text = normalizeText(input);

  const multi = /(\d+)\s*(?:x|×)\s*(\d+(?:\.\d+)?)\s*([a-z]+)/.exec(text);
  if (multi) {
    const count = Number(multi[1]);
    const amount = Number(multi[2]);
    const unit = UNIT_ALIASES[multi[3] ?? ''];
    if (unit && count > 0 && amount > 0) return { count, amount, unit };
  }

  const single = /(\d+(?:\.\d+)?)\s*([a-z]+)/.exec(text);
  if (single) {
    const unit = UNIT_ALIASES[single[2] ?? ''];
    if (unit) return { count: 1, amount: Number(single[1]), unit };
  }

  return null;
}

/** Convert a pack size to its base unit so "1kg" and "1000g" compare equal. */
export function baseAmount(pack: PackSize): number {
  return pack.count * pack.amount * (TO_BASE[pack.unit] ?? 1);
}

export function baseUnit(pack: PackSize): string {
  if (pack.unit === 'l' || pack.unit === 'ml') return 'ml';
  if (pack.unit === 'kg' || pack.unit === 'g' || pack.unit === 'mg') return 'g';
  return pack.unit;
}

/** Price per base unit, or null when the pack size is unusable. */
export function unitPrice(price: number, pack: PackSize | null): number | null {
  if (!pack) return null;
  const amount = baseAmount(pack);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  return price / amount;
}

export function tokenize(input: string): string[] {
  return normalizeTitle(input)
    .split(' ')
    .filter((token) => token.length > 0 && !STOPWORDS.has(token));
}

/**
 * Dice coefficient over token sets, 0..1. Deterministic.
 * Dice is used rather than Jaccard because Jaccard at a 0.85 threshold would
 * only ever fire on near-identical titles, making tier 3 unreachable.
 */
export function tokenOverlap(a: string, b: string): number {
  const left = new Set(tokenize(a));
  const right = new Set(tokenize(b));
  if (left.size === 0 || right.size === 0) return 0;

  let shared = 0;
  for (const token of left) {
    if (right.has(token)) shared += 1;
  }
  return (2 * shared) / (left.size + right.size);
}

/** Alphanumeric key for identifiers: " ABC-123 " -> "abc123". */
export function keyOf(input: string | null | undefined): string {
  if (!input) return '';
  return input.toLowerCase().replace(/[^a-z0-9]/g, '');
}
