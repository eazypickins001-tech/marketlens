import test from 'node:test';
import assert from 'node:assert/strict';

import { briefSubject, briefText, sendEmail } from '../src/mail.js';

const message = {
  to: 'owner@shop.rw',
  from: 'MarketLens <brief@getajira.online>',
  subject: 'test',
  html: '<p>hi</p>',
  text: 'hi',
};

test('sendEmail posts the expected payload and returns the id', async () => {
  let seenUrl = '';
  let seenBody = '';

  const fake = (async (url: string | URL | Request, init?: RequestInit) => {
    seenUrl = String(url);
    seenBody = String(init?.body);
    return new Response(JSON.stringify({ id: 'abc-123' }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  }) as typeof fetch;

  const result = await sendEmail('key', message, fake);

  assert.equal(seenUrl, 'https://api.resend.com/emails');
  assert.equal(result.ok, true);
  assert.equal(result.id, 'abc-123');

  const body = JSON.parse(seenBody) as Record<string, unknown>;
  assert.deepEqual(body.to, ['owner@shop.rw']);
  assert.equal(body.subject, 'test');
  assert.equal(body.text, 'hi');
});

test('sendEmail surfaces the Resend error message', async () => {
  const fake = (async () =>
    new Response(JSON.stringify({ message: 'domain is not verified' }), {
      status: 403,
      headers: { 'content-type': 'application/json' },
    })) as typeof fetch;

  const result = await sendEmail('key', message, fake);
  assert.equal(result.ok, false);
  assert.match(result.reason ?? '', /not verified/);
});

test('sendEmail refuses without a key or recipient', async () => {
  const fake = (async () => new Response('{}')) as typeof fetch;
  assert.equal((await sendEmail('', message, fake)).ok, false);
  assert.equal((await sendEmail('key', { ...message, to: '' }, fake)).ok, false);
});

test('sendEmail survives a network exception', async () => {
  const fake = (async () => {
    throw new Error('ECONNRESET');
  }) as typeof fetch;
  const result = await sendEmail('key', message, fake);
  assert.equal(result.ok, false);
  assert.match(result.reason ?? '', /ECONNRESET/);
});

test('subject reflects the number of findings', () => {
  assert.equal(briefSubject(0), 'Your Monday price check: all quiet');
  assert.equal(briefSubject(1), 'Your Monday price check: 1 thing worth a look');
  assert.equal(briefSubject(3), 'Your Monday price check: 3 things worth a look');
});

test('plain-text body lists findings and never invents numbers', () => {
  const text = briefText('Shop', [
    { type: 'PRICE_DROP', subjectId: 'comp-1', oldValue: 35000, newValue: 32000 },
  ]);
  assert.match(text, /Competitor price fell/);
  assert.match(text, /35000 -> 32000/);
  assert.match(text, /stored facts only/);
});

test('plain-text body says so when nothing changed', () => {
  assert.match(briefText('Shop', []), /Nothing material changed/);
});
