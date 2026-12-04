import test from 'node:test';
import assert from 'node:assert/strict';
import { renderBrief, type BriefInput } from '../src/render/brief.js';
import { stripStrategyCodes } from '../src/core/strategy.js';

const base: BriefInput = {
  tenantName: 'Ajira Demo Store',
  generatedAt: '2026-11-28',
  narrative: 'One competitor cut prices this week.',
  strategy: '',
  findings: [],
  opportunities: [],
  prices: [],
  confirm: [],
  unmatched: [],
  failures: [],
  ruleVersion: '1.0.0',
};

test('an empty period says so instead of pretending', () => {
  const html = renderBrief(base);
  assert.match(html, /Nothing material changed/);
});

test('escapes user-controlled text', () => {
  const html = renderBrief({ ...base, tenantName: '<script>alert(1)</script>', narrative: 'a & b < c' });
  assert.ok(!html.includes('<script>alert(1)</script>'));
  assert.match(html, /&lt;script&gt;/);
  assert.match(html, /a &amp; b &lt; c/);
});

test('renders a finding with before and after values', () => {
  const html = renderBrief({
    ...base,
    findings: [
      {
        id: 'PRICE_DROP:comp-1:2026-11-28',
        type: 'PRICE_DROP',
        subjectId: 'comp-1',
        oldValue: 26000,
        newValue: 22000,
        delta: -4000,
        unit: 'price',
        confidence: 1,
        ruleVersion: '1.0.0',
        capturedAt: '2026-11-28T06:00:00Z',
      },
    ],
  });

  assert.match(html, /Competitor price fell/);
  assert.match(html, /26,000/);
  assert.match(html, /22,000/);
  assert.match(html, /1 finding\(s\)/);
});

test('renders the strategy section when there is advice', () => {
  const html = renderBrief({ ...base, strategy: 'You charge 39000 RWF where a competitor charges 32000.' });
  assert.match(html, /The short version/);
  assert.match(html, /39000 RWF/);
});

test('omits the strategy section when there is nothing to advise', () => {
  assert.ok(!renderBrief(base).includes('The short version'));
});

test('renders tracked prices in the local currency', () => {
  const html = renderBrief({
    ...base,
    prices: [{ label: 'Kigali Discount', amount: 35000, currency: 'RWF', source: 'meta' }],
  });
  assert.match(html, /RWF 35,000/);
  assert.match(html, /Kigali Discount/);
  assert.match(html, /meta/);
});

test('shows your price beside the competitor price and the gap', () => {
  const html = renderBrief({
    ...base,
    prices: [
      {
        label: 'Pointek',
        amount: 257500,
        currency: 'NGN',
        source: 'json-ld',
        url: 'https://example.com/hot-70',
        ourLabel: 'Infinix Hot 70 4GB+128GB',
        ourAmount: 224900,
        ourCurrency: 'NGN',
        ourUrl: 'https://ourshop.example/hot-70',
        theirLabel: 'Infinix Hot 70 4GB+128GB',
      },
    ],
  });
  assert.match(html, /Your price/);
  assert.match(html, /NGN 224,900/);
  assert.match(html, /NGN 257,500/);
  assert.match(html, /You&#39;re NGN 32,600 lower|You're NGN 32,600 lower/);
  assert.match(html, /12.7%/);
});

test('reports failures instead of a zero price', () => {
  const html = renderBrief({
    ...base,
    failures: [{ url: 'https://rival.rw/x', reason: 'HTTP 429' }],
  });
  assert.match(html, /Sources unavailable/);
  assert.match(html, /HTTP 429/);
  assert.match(html, /never as a price of zero/);
});

test('lists items awaiting confirmation', () => {
  const html = renderBrief({
    ...base,
    confirm: [{ label: 'Xiaomi Bulb', competitor: 'Xiaomi Mi LED', confidence: 0.8, method: 'brand+title+price' }],
  });
  assert.match(html, /Needs your confirmation \(1\)/);
  assert.match(html, /Xiaomi Bulb/);
  assert.match(html, /0\.80/);
});

test('turns an opportunity into steps, with no internal codes', () => {
  const html = renderBrief({
    ...base,
    opportunities: [
      {
        id: 'CONTENT_GAP:naira4coin',
        type: 'CONTENT_GAP',
        subject: 'naira4coin',
        severity: 'high',
        evidence: { keyword: 'naira4coin', volume: 1300, position: null, url: null, capturedAt: '2026-11-28' },
        summary: 'You do not rank for naira4coin.',
      },
    ],
  });
  assert.match(html, /Do this first/);
  assert.match(html, /Build a page for/);
  assert.match(html, /<ol>/);
  assert.match(html, /Ask about done-for-you/);
  assert.ok(!html.includes('CONTENT_GAP'));
});

test('strips internal opportunity codes from prose', () => {
  const text = stripStrategyCodes('Do the thing. [CONTENT_GAP:naira4coin] Then this.');
  assert.ok(!text.includes('CONTENT_GAP'));
  assert.match(text, /Do the thing\. Then this\./);
});
test('says when rank changes were withheld for verification', () => {
  const html = renderBrief({ ...base, withheldRanks: 2 });
  assert.match(html, /2 keyword change\(s\) could not be verified/);
});
test('shows unconfirmed rankings as a range', () => {
  const html = renderBrief({
    ...base,
    unconfirmedRanks: [{ keyword: 'led bulb', min: 5, max: 9, state: 'pending' }],
  });
  assert.match(html, /Unconfirmed rankings/);
  assert.match(html, /between #5 and #9/);
});