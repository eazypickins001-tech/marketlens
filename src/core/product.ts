/**
 * Product identity from a page: title, brand and GTIN.
 * Used to build a competitor item that the matcher can reason about.
 */

import { jsonLdBlocks, metaTags } from './extract.js';

export interface ProductMeta {
  title?: string;
  brand?: string;
  gtin?: string;
}

export function extractProductMeta(html: string): ProductMeta {
  const out: ProductMeta = {};
  const tags = metaTags(html);

  const first = (pattern: RegExp): string | undefined =>
    tags.find((tag) => pattern.test(tag.key))?.content;

  const title = first(/^(og:title|twitter:title)$/i) ?? titleTag(html);
  const brand = first(/^(og:brand|product:brand|brand)$/i);
  const gtin = first(/^(product:retailer_item_id|product:sku|gtin\d*|barcode)$/i);

  if (title) out.title = title;
  if (brand) out.brand = brand;
  if (gtin) out.gtin = gtin;

  for (const block of jsonLdBlocks(html)) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(block);
    } catch {
      continue;
    }
    const found = walk(parsed, 0);
    if (found) {
      if (!out.title && found.title) out.title = found.title;
      if (!out.brand && found.brand) out.brand = found.brand;
      if (!out.gtin && found.gtin) out.gtin = found.gtin;
    }
    if (out.title && out.brand && out.gtin) break;
  }

  return out;
}

function titleTag(html: string): string | undefined {
  const match = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
  const value = match?.[1]?.replace(/\s+/g, ' ').trim();
  return value ? value : undefined;
}

function walk(node: unknown, depth: number): ProductMeta | null {
  if (!node || typeof node !== 'object' || depth > 8) return null;

  if (Array.isArray(node)) {
    for (const child of node) {
      const found = walk(child, depth + 1);
      if (found) return found;
    }
    return null;
  }

  const object = node as Record<string, unknown>;
  const out: ProductMeta = {};

  if (typeof object['name'] === 'string') out.title = object['name'];

  const brand = object['brand'];
  if (typeof brand === 'string') out.brand = brand;
  else if (brand && typeof brand === 'object') {
    const name = (brand as Record<string, unknown>)['name'];
    if (typeof name === 'string') out.brand = name;
  }

  for (const key of ['gtin13', 'gtin12', 'gtin', 'sku']) {
    const value = object[key];
    if (typeof value === 'string' || typeof value === 'number') {
      out.gtin = String(value);
      break;
    }
  }

  if (out.title || out.brand || out.gtin) return out;

  for (const key of ['offers', '@graph', 'mainEntity', 'itemListElement']) {
    if (key in object) {
      const found = walk(object[key], depth + 1);
      if (found) return found;
    }
  }
  return null;
}
