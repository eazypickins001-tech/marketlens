/**
 * DataForSEO provider - Google organic SERP (ADR-004 / ADR-016).
 *
 * Authentication is HTTP Basic with login:password (not an API key).
 *
 * Two modes:
 *   live   POST /live/advanced          $2.00 / 1k SERPs, ~6 s
 *   queue  POST /task_post + /task_get  $0.60 / 1k SERPs, ~5 min
 *
 * Cost is billed per 10 organic results, so depth 100 costs 10x depth 10.
 * Keep depth at 10 unless there is a reason.
 */

import { sleep } from './util.js';
import type { Fetcher, SerpProvider, SerpQuery, SerpResult } from './types.js';

export interface DataForSeoOptions {
  login: string;
  password: string;
  mode?: 'live' | 'queue';
  baseUrl?: string;
  fetchImpl?: Fetcher;
  pollIntervalMs?: number;
  pollTimeoutMs?: number;
}

interface DfsItem {
  type?: string;
  rank_group?: number;
  rank_absolute?: number;
  url?: string;
  domain?: string;
  title?: string;
  is_paid?: boolean;
}

interface DfsTask {
  id?: string;
  status_code?: number;
  status_message?: string;
  result?: Array<{ items?: DfsItem[] }>;
}

interface DfsResponse {
  status_code?: number;
  status_message?: string;
  tasks?: DfsTask[];
}

const OK = 20000;

export function createDataForSeoProvider(opts: DataForSeoOptions): SerpProvider {
  const base = (opts.baseUrl ?? 'https://api.dataforseo.com/v3/serp/google/organic').replace(/\/+$/, '');
  const doFetch = opts.fetchImpl ?? fetch;
  const mode = opts.mode ?? 'queue';
  const pollIntervalMs = opts.pollIntervalMs ?? 10_000;
  const pollTimeoutMs = opts.pollTimeoutMs ?? 300_000;

  const authHeader = (): string => {
    if (!opts.login || !opts.password) throw new Error('DATAFORSEO_LOGIN / DATAFORSEO_PASSWORD are missing');
    const token = Buffer.from(`${opts.login}:${opts.password}`).toString('base64');
    return `Basic ${token}`;
  };

  const post = async (path: string, body: unknown): Promise<DfsResponse> => {
    const response = await doFetch(`${base}/${path}`, {
      method: 'POST',
      headers: {
        Authorization: authHeader(),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      throw new Error(`DataForSEO ${path} failed: ${response.status} ${response.statusText}`);
    }
    return (await response.json()) as DfsResponse;
  };

  const get = async (path: string): Promise<DfsResponse> => {
    const response = await doFetch(`${base}/${path}`, {
      method: 'GET',
      headers: { Authorization: authHeader() },
    });
    if (!response.ok) {
      throw new Error(`DataForSEO ${path} failed: ${response.status} ${response.statusText}`);
    }
    return (await response.json()) as DfsResponse;
  };

  const taskPayload = (query: SerpQuery): unknown[] => [
    {
      keyword: query.keyword,
      location_name: query.location ?? 'Rwanda',
      language_code: query.language ?? 'en',
      depth: query.depth ?? 10,
    },
  ];

  return {
    name: 'dataforseo',
    async fetchSerp(query: SerpQuery): Promise<SerpResult[]> {
      if (mode === 'live') {
        const data = await post('live/advanced', taskPayload(query));
        const task = data.tasks?.[0];
        if (!task || task.status_code !== OK) {
          throw new Error(`DataForSEO live task failed: ${task?.status_code} ${task?.status_message ?? ''}`);
        }
        return usable(task);
      }

      const created = await post('task_post', taskPayload(query));
      const taskId = created.tasks?.[0]?.id;
      if (!taskId) throw new Error('DataForSEO did not return a task id');

      const deadline = Date.now() + pollTimeoutMs;
      while (Date.now() < deadline) {
        await sleep(pollIntervalMs);
        const polled = await get(`task_get/advanced/${taskId}`);
        const task = polled.tasks?.[0];
        if (!task) continue;
        if (task.status_code === OK && task.result) return usable(task);
        if (task.status_code && task.status_code >= 40000) {
          throw new Error(`DataForSEO queue task failed: ${task.status_code} ${task.status_message ?? ''}`);
        }
      }
      throw new Error(`DataForSEO queue task ${taskId} timed out after ${pollTimeoutMs} ms`);
    },
  };
}

const isRedirect = (url: string): boolean => /^https?:\/\/(www\.)?google\.[a-z.]+\/goto/i.test(url);

/**
 * Observed 2026-11-28: this account returns google.com/goto for every organic
 * result in Rwanda and Kenya, on both device profiles, while Serper returns
 * clean URLs for the same queries. Silently returning an empty list hid the
 * problem, so a redirect-only SERP is now a hard error.
 */
function usable(task: DfsTask): SerpResult[] {
  const organic = (task.result?.[0]?.items ?? []).filter(
    (item) => item.type === 'organic' && typeof item.url === 'string',
  );
  const results = toResults(task);

  if (organic.length > 0 && results.length === 0) {
    throw new Error(
      'DataForSEO returned only google.com/goto redirect URLs, so no rank can be matched. ' +
        'Use RANK_PROVIDER=serper, or check the DataForSEO account plan.',
    );
  }

  return results;
}

function toResults(task: DfsTask): SerpResult[] {
  const items = task.result?.[0]?.items ?? [];
  return items
    .filter((item) => item.type === 'organic' && typeof item.url === 'string' && !item.is_paid)
    // A redirect cannot be matched to a real storefront, so it is not a rank.
    .filter((item) => !isRedirect(item.url as string))
    .map((item, index) => ({
      url: item.url as string,
      // rank_group is the position among organic results; rank_absolute counts
      // every element on the page (maps, ads, videos) and would be misleading.
      position: item.rank_group ?? item.rank_absolute ?? index + 1,
      title: item.title ?? '',
    }));
}
