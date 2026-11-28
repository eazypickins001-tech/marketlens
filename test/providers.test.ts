import test from 'node:test';
import assert from 'node:assert/strict';
import { createSerperProvider } from '../src/providers/serper.js';
import { createDataForSeoProvider } from '../src/providers/dataforseo.js';
import { positionOf } from '../src/providers/util.js';
import { createRankProvider, loadRankConfig } from '../src/config.js';
import type { Fetcher } from '../src/providers/types.js';

const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

test('serper sends the API key and parses organic results', async () => {
  let seenKey: string | null = null;
  let seenQuery = '';

  const fake: Fetcher = async (_input, init) => {
    const headers = new Headers(init?.headers as Record<string, string>);
    seenKey = headers.get('X-API-KEY');
    const body = JSON.parse(String(init?.body)) as { q: string };
    seenQuery = body.q;
    return json({
      organic: [
        { link: 'https://a.rw/x', title: 'A', position: 1 },
        { link: 'https://b.rw/y', title: 'B' },
      ],
    });
  };

  const provider = createSerperProvider({ apiKey: 'secret', fetchImpl: fake });
  const results = await provider.fetchSerp({ keyword: 'led bulb' });

  assert.equal(seenKey, 'secret');
  assert.equal(seenQuery, 'led bulb');
  assert.equal(results.length, 2);
  assert.equal(results[0]!.position, 1);
  assert.equal(results[1]!.position, 2, 'missing position falls back to index');
});

test('serper fails loudly without a key', async () => {
  const provider = createSerperProvider({ apiKey: '' });
  await assert.rejects(() => provider.fetchSerp({ keyword: 'x' }), /SERPER_API_KEY/);
});

test('serper surfaces an API error message', async () => {
  const fake: Fetcher = async () => json({ message: 'Unauthorized' });
  const provider = createSerperProvider({ apiKey: 'k', fetchImpl: fake });
  await assert.rejects(() => provider.fetchSerp({ keyword: 'x' }), /Unauthorized/);
});

test('dataforseo live mode keeps only organic items and uses rank_absolute', async () => {
  const fake: Fetcher = async (_input, init) => {
    const auth = new Headers(init?.headers as Record<string, string>).get('Authorization');
    assert.match(auth ?? '', /^Basic /);
    return json({
      status_code: 20000,
      tasks: [
        {
          status_code: 20000,
          result: [
            {
              items: [
                { type: 'organic', rank_absolute: 1, url: 'https://a.rw/x', title: 'A' },
                { type: 'featured_snippet', rank_absolute: 2, url: 'https://c.rw/z', title: 'C' },
                { type: 'organic', rank_group: 3, url: 'https://b.rw/y', title: 'B' },
              ],
            },
          ],
        },
      ],
    });
  };

  const provider = createDataForSeoProvider({ login: 'l', password: 'p', mode: 'live', fetchImpl: fake });
  const results = await provider.fetchSerp({ keyword: 'led bulb' });

  assert.equal(results.length, 2, 'featured snippet is not an organic result');
  assert.deepEqual(
    results.map((r) => r.position),
    [1, 3],
  );
});

test('dataforseo queue mode posts a task then polls for the result', async () => {
  const calls: string[] = [];

  const fake: Fetcher = async (input) => {
    const url = String(input);
    calls.push(url);
    if (url.includes('task_post')) {
      return json({ status_code: 20000, tasks: [{ id: 'task-1', status_code: 20000 }] });
    }
    return json({
      status_code: 20000,
      tasks: [
        {
          status_code: 20000,
          result: [{ items: [{ type: 'organic', rank_absolute: 4, url: 'https://a.rw/x', title: 'A' }] }],
        },
      ],
    });
  };

  const provider = createDataForSeoProvider({
    login: 'l',
    password: 'p',
    mode: 'queue',
    fetchImpl: fake,
    pollIntervalMs: 1,
    pollTimeoutMs: 1000,
  });

  const results = await provider.fetchSerp({ keyword: 'led bulb' });

  assert.equal(results.length, 1);
  assert.equal(results[0]!.position, 4);
  assert.ok(calls[0]!.includes('task_post'));
  assert.ok(calls[1]!.includes('task_get'));
});

test('dataforseo queue mode throws on a task error status', async () => {
  const fake: Fetcher = async (input) => {
    const url = String(input);
    if (url.includes('task_post')) {
      return json({ status_code: 20000, tasks: [{ id: 'task-9', status_code: 20000 }] });
    }
    return json({ status_code: 20000, tasks: [{ status_code: 40201, status_message: 'Not enough money' }] });
  };

  const provider = createDataForSeoProvider({
    login: 'l',
    password: 'p',
    mode: 'queue',
    fetchImpl: fake,
    pollIntervalMs: 1,
    pollTimeoutMs: 500,
  });

  await assert.rejects(() => provider.fetchSerp({ keyword: 'x' }), /40201|Not enough money/);
});

test('dataforseo drops paid items and google redirects', async () => {
  const fake: Fetcher = async () =>
    json({
      status_code: 20000,
      tasks: [
        {
          status_code: 20000,
          result: [
            {
              items: [
                { type: 'organic', rank_group: 1, url: 'https://google.com/goto?url=abc', title: 'Ad' },
                { type: 'organic', rank_group: 2, url: 'https://paid.rw/x', title: 'Paid', is_paid: true },
                { type: 'organic', rank_group: 3, url: 'https://real.rw/led', title: 'Real' },
              ],
            },
          ],
        },
      ],
    });

  const provider = createDataForSeoProvider({ login: 'l', password: 'p', mode: 'live', fetchImpl: fake });
  const results = await provider.fetchSerp({ keyword: 'led bulb' });

  assert.deepEqual(
    results.map((r) => r.url),
    ['https://real.rw/led'],
  );
  assert.equal(results[0]!.position, 3);
});

test('dataforseo fails loudly when every organic result is a redirect', async () => {
  const fake: Fetcher = async () =>
    json({
      status_code: 20000,
      tasks: [
        {
          status_code: 20000,
          result: [
            {
              items: [
                { type: 'organic', rank_group: 1, url: 'https://google.com/goto?url=a', domain: 'google.com' },
                { type: 'organic', rank_group: 2, url: 'https://google.com/goto?url=b', domain: 'google.com' },
              ],
            },
          ],
        },
      ],
    });

  const provider = createDataForSeoProvider({ login: 'l', password: 'p', mode: 'live', fetchImpl: fake });
  await assert.rejects(() => provider.fetchSerp({ keyword: 'x' }), /redirect URLs/);
});

test('positionOf matches by host and path, ignoring www and trailing slash', () => {
  const results = [
    { url: 'https://www.shop.rw/led-bulb/', position: 5, title: '' },
    { url: 'https://other.rw/x', position: 6, title: '' },
  ];
  assert.equal(positionOf(results, 'https://shop.rw/led-bulb'), 5);
  assert.equal(positionOf(results, 'https://shop.rw/not-there'), null);
});

test('config rejects an unknown provider', () => {
  assert.throws(() => loadRankConfig({ RANK_PROVIDER: 'google' }), /RANK_PROVIDER must be/);
});

test('config selects the provider and demands its credentials', () => {
  assert.throws(() => createRankProvider(loadRankConfig({ RANK_PROVIDER: 'serper' })), /SERPER_API_KEY/);
  assert.throws(
    () => createRankProvider(loadRankConfig({ RANK_PROVIDER: 'dataforseo' })),
    /DATAFORSEO_LOGIN/,
  );

  const serper = createRankProvider(loadRankConfig({ RANK_PROVIDER: 'serper', SERPER_API_KEY: 'k' }));
  assert.equal(serper.name, 'serper');

  const dfs = createRankProvider(
    loadRankConfig({ RANK_PROVIDER: 'dataforseo', DATAFORSEO_LOGIN: 'l', DATAFORSEO_PASSWORD: 'p' }),
  );
  assert.equal(dfs.name, 'dataforseo');
});
