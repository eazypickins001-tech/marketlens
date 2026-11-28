/**
 * Serper provider — SERP only (ADR-004).
 * Returns Google organic results. No keyword volume, no backlinks, no audits.
 */

import type { Fetcher, SerpProvider, SerpQuery, SerpResult } from './types.js';

export interface SerperOptions {
  apiKey: string;
  gl?: string;
  hl?: string;
  endpoint?: string;
  fetchImpl?: Fetcher;
}

interface SerperOrganic {
  link?: string;
  title?: string;
  position?: number;
}

interface SerperResponse {
  organic?: SerperOrganic[];
  credits?: number;
  message?: string;
}

export function createSerperProvider(opts: SerperOptions): SerpProvider {
  const endpoint = opts.endpoint ?? 'https://google.serper.dev/search';
  const doFetch = opts.fetchImpl ?? fetch;

  return {
    name: 'serper',
    async fetchSerp(query: SerpQuery): Promise<SerpResult[]> {
      if (!opts.apiKey) throw new Error('SERPER_API_KEY is missing');

      const response = await doFetch(endpoint, {
        method: 'POST',
        headers: {
          'X-API-KEY': opts.apiKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          q: query.keyword,
          gl: opts.gl ?? 'ke',
          hl: opts.hl ?? query.language ?? 'en',
          num: query.depth ?? 20,
        }),
      });

      if (!response.ok) {
        throw new Error(`Serper request failed: ${response.status} ${response.statusText}`);
      }

      const data = (await response.json()) as SerperResponse;
      if (!data.organic && data.message) {
        throw new Error(`Serper error: ${data.message}`);
      }

      const organic = data.organic ?? [];
      return organic
        .filter((item): item is SerperOrganic & { link: string } => typeof item.link === 'string')
        .map((item, index) => ({
          url: item.link,
          // Serper normally supplies a position; the index is a safe fallback.
          position: typeof item.position === 'number' ? item.position : index + 1,
          title: item.title ?? '',
        }));
    },
  };
}
