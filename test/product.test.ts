import test from 'node:test';
import assert from 'node:assert/strict';
import { extractProductMeta } from '../src/core/product.js';

test('reads og:title and product:brand meta tags', () => {
  const html = `<html><head>
    <meta property="og:title" content="Xiaomi Mi LED Smart Bulb" />
    <meta property="product:brand" content="Xiaomi" />
  </head><body></body></html>`;

  const meta = extractProductMeta(html);
  assert.equal(meta.title, 'Xiaomi Mi LED Smart Bulb');
  assert.equal(meta.brand, 'Xiaomi');
});

test('falls back to the <title> element', () => {
  const meta = extractProductMeta('<html><head><title>  LED Bulb G95 | Shop  </title></head></html>');
  assert.equal(meta.title, 'LED Bulb G95 | Shop');
});

test('reads name, brand object and gtin from JSON-LD', () => {
  const html = `<html><head>
    <script type="application/ld+json">
      {"@type":"Product","name":"Mi Smart Bulb","brand":{"@type":"Brand","name":"Xiaomi"},"gtin13":"6934177791421","offers":{"@type":"Offer","price":"35000","priceCurrency":"RWF"}}
    </script>
  </head></html>`;

  const meta = extractProductMeta(html);
  assert.equal(meta.title, 'Mi Smart Bulb');
  assert.equal(meta.brand, 'Xiaomi');
  assert.equal(meta.gtin, '6934177791421');
});

test('survives malformed JSON-LD', () => {
  const html = `<script type="application/ld+json">{oops}</script><title>Fallback</title>`;
  assert.equal(extractProductMeta(html).title, 'Fallback');
});

test('returns an empty object when nothing is present', () => {
  assert.deepEqual(extractProductMeta('<html><body>nothing</body></html>'), {});
});
