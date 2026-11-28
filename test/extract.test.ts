import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractPagePrice,
  isPlausibleForCurrency,
  jsonLdBlocks,
  stripHtml,
} from '../src/core/extract.js';

const shopifyMeta = `<!doctype html><html><head>
  <meta property="og:title" content="Xiaomi Mi LED" />
  <meta property="product:price:amount" content="35,000" />
  <meta property="product:price:currency" content="RWF" />
</head><body><span>Price: 35,000 RF</span></body></html>`;

const jsonLdOnly = `<!doctype html><html><head>
  <script type="application/ld+json">{"@type":"Product","name":"X","offers":[{"@type":"Offer","price":"35,000","priceCurrency":"RWF"}]}</script>
</head><body>No price in text</body></html>`;

const textOnly = `<!doctype html><html><body><div>Price: 35,000 RF</div></body></html>`;

const specSheet = `<!doctype html><html><body>
  <h1>LED Emergency Bulb</h1>
  <p>Frequency 50/60 Hz. RF 433MHz module. Input 90-260 VAC. 7W. 650lm.</p>
</body></html>`;

test('meta tags win over everything else', () => {
  const result = extractPagePrice({ html: shopifyMeta });
  assert.ok(result);
  assert.equal(result!.source, 'meta');
  assert.equal(result!.amount, 35000);
  assert.equal(result!.currency, 'RWF');
});

test('JSON-LD is used when there are no price meta tags', () => {
  const result = extractPagePrice({ html: jsonLdOnly });
  assert.ok(result);
  assert.equal(result!.source, 'json-ld');
  assert.equal(result!.amount, 35000);
  assert.equal(result!.currency, 'RWF');
});

test('text fallback understands the "RF" franc abbreviation', () => {
  const result = extractPagePrice({ html: textOnly });
  assert.ok(result);
  assert.equal(result!.source, 'text');
  assert.equal(result!.amount, 35000);
  assert.equal(result!.currency, 'RWF');
});

test('a spec sheet with "RF 433MHz" yields no price', () => {
  assert.equal(extractPagePrice({ html: specSheet }), null);
});

test('malformed JSON-LD does not throw and falls through', () => {
  const broken = `<html><head><script type="application/ld+json">{not json}</script></head>
    <body>Now 12,000 Rwf</body></html>`;
  const result = extractPagePrice({ html: broken });
  assert.ok(result);
  assert.equal(result!.source, 'text');
  assert.equal(result!.amount, 12000);
});

test('preferred currency wins when the page lists two', () => {
  const page = `<html><body>$20 or 25,000 Rwf</body></html>`;
  assert.equal(extractPagePrice({ html: page, preferredCurrency: 'RWF' })!.amount, 25000);
  assert.equal(extractPagePrice({ html: page, preferredCurrency: 'USD' })!.amount, 20);
});

test('currency plausibility floors filter model numbers', () => {
  assert.equal(isPlausibleForCurrency('RWF', 5000), true);
  assert.equal(isPlausibleForCurrency('RWF', 433), false);
  assert.equal(isPlausibleForCurrency('USD', 19.99), true);
});

test('jsonLdBlocks extracts every JSON-LD script', () => {
  const html = `<script type="application/ld+json">{"a":1}</script>
    <script type='application/ld+json'>{"b":2}</script>
    <script type="text/javascript">var x=1;</script>`;
  assert.equal(jsonLdBlocks(html).length, 2);
});

test('stripHtml removes script, style and tags', () => {
  const text = stripHtml('<style>p{}</style><p>Hello &amp; welcome</p><script>x=1</script>');
  assert.equal(text, 'Hello & welcome');
});
