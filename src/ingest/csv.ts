/**
 * Catalogue import (deterministic).
 *
 * Takes a CSV export (Shopify product export, or a hand-made sheet) and turns
 * it into CatalogueItem rows, or explains exactly which row is wrong.
 *
 * No dependencies: a CSV parser small enough to read in one sitting.
 */

import { parseAmount } from '../core/price.js';
import type { CatalogueItem } from '../types.js';

export interface CatalogueError {
  row: number;
  message: string;
}

export interface CatalogueParseResult {
  items: CatalogueItem[];
  errors: CatalogueError[];
}

const HEADER_ALIASES: Record<string, string[]> = {
  sku: ['sku', 'code', 'product code', 'variant sku'],
  gtin: ['gtin', 'barcode', 'ean', 'upc'],
  brand: ['brand', 'vendor', 'manufacturer'],
  title: ['title', 'name', 'product', 'product name', 'product title'],
  packSize: ['pack_size', 'packsize', 'pack size', 'size', 'variant'],
  price: ['price', 'selling price', 'retail price', 'variant price'],
  cost: ['cost', 'unit cost', 'cost price', 'buying price'],
  currency: ['currency', 'ccy'],
  url: ['url', 'link', 'product url', 'handle'],
};

/** RFC4180-ish: quotes, escaped quotes, CRLF, BOM. */
export function parseCsv(input: string): string[][] {
  const text = input.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index] ?? '';

    if (quoted) {
      if (char === '"') {
        if (text[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          quoted = false;
        }
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"') {
      quoted = true;
    } else if (char === ',') {
      row.push(field);
      field = '';
    } else if (char === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (char !== '\r') {
      field += char;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((cells) => cells.some((cell) => cell.trim().length > 0));
}

function mapHeaders(header: string[]): Record<string, number> {
  const index: Record<string, number> = {};
  header.forEach((cell, position) => {
    const clean = cell.trim().toLowerCase();
    for (const [field, aliases] of Object.entries(HEADER_ALIASES)) {
      if (aliases.includes(clean) && index[field] === undefined) {
        index[field] = position;
      }
    }
  });
  return index;
}

export function parseCatalogue(csv: string, options: { defaultCurrency?: string } = {}): CatalogueParseResult {
  const rows = parseCsv(csv);
  const header = rows[0];
  if (!header) return { items: [], errors: [{ row: 0, message: 'file is empty' }] };

  const columns = mapHeaders(header);
  const missing = ['title', 'price'].filter((field) => columns[field] === undefined);
  if (missing.length > 0) {
    return { items: [], errors: [{ row: 0, message: `missing required column(s): ${missing.join(', ')}` }] };
  }

  const items: CatalogueItem[] = [];
  const errors: CatalogueError[] = [];

  rows.slice(1).forEach((cells, offset) => {
    const rowNumber = offset + 2; // 1-based, counting the header
    const get = (field: string): string | null => {
      const position = columns[field];
      if (position === undefined) return null;
      const value = cells[position];
      if (value === undefined) return null;
      const trimmed = value.trim();
      return trimmed.length > 0 ? trimmed : null;
    };

    const title = get('title');
    if (!title) {
      errors.push({ row: rowNumber, message: 'missing title' });
      return;
    }

    const rawPrice = get('price');
    const price = rawPrice === null ? null : parseAmount(rawPrice);
    if (price === null) {
      errors.push({ row: rowNumber, message: `unparseable price: ${rawPrice ?? '(empty)'}` });
      return;
    }

    const rawCost = get('cost');
    const cost = rawCost === null ? null : parseAmount(rawCost);
    if (rawCost !== null && cost === null) {
      errors.push({ row: rowNumber, message: `unparseable cost: ${rawCost}` });
      return;
    }

    const currency = (get('currency') ?? options.defaultCurrency ?? 'RWF').toUpperCase();
    const sku = get('sku');

    items.push({
      id: sku ? `sku:${sku}` : `row:${rowNumber}`,
      sku,
      gtin: get('gtin'),
      brand: get('brand'),
      title,
      packSize: get('packSize'),
      price,
      cost,
      currency,
      url: get('url'),
    });
  });

  return { items, errors };
}
