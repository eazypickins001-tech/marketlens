/**
 * Serper provider — rank checks only (ADR-004).
 * Serper returns Google SERP results; it does not provide keyword volume,
 * backlinks or audits. Do not use it for those.
 */

export interface SerpResult {
  url: string;
  position: number;
  title: string;
}

export interface SerpOptions {
  apiKey: string;
  gl?: string;
  hl?: string;
  endpoint?: string;
  fetchImpl?: typeof fetch;
}

interface SerperOrganic {
  link?: string;
  title?: string;
  position?: number;
}

interface SerperResponse {
  organic?: SerperOrganic[];
}

export async function fetchSerp(keyword: string, opts: SerpOptions): Promise<SerpResult[]> {
  if (!opts.apiKey) throw new Error('SERPER_API_KEY is missing');

  const endpoint = opts.endpoint ?? 'https://google.serper.dev/search';
  const doFetch = opts.fetchImpl ?? fetch;

  const response = await doFetch(endpoint, {
    method: 'POST',
    headers: {
      'X-API-KEY': opts.apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      q: keyword,
      gl: opts.gl ?? 'ke',
      hl: opts.hl ?? 'en',
      num: 100,
    }),
  });

  if (!response.ok) {
    throw new Error(`Serper request failed: ${response.status} ${response.statusText}`);
  }

  const data = (await response.json()) as SerperResponse;
  const organic = data.organic ?? [];

  return organic
    .filter((item): item is SerperOrganic & { link: string } => typeof item.link === 'string')
    .map((item, index) => ({
      url: item.link,
      position: typeof item.position === 'number' ? item.position : index + 1,
      title: item.title ?? '',
    }));
}

/** Find our own position, or null when we are not in the top results. */
export function positionOf(results: SerpResult[], targetUrl: string): number | null {
  const normalizedTarget = normaliseUrl(targetUrl);
  for (const result of results) {
    if (normaliseUrl(result.url) === normalizedTarget) return result.position;
  }
  return null;
}

function normaliseUrl(input: string): string {
  try {
    const url = new URL(input);
    const host = url.hostname.replace(/^www\./, '').toLowerCase();
    const path = url.pathname.replace(/\/+$/, '').toLowerCase();
    return `${host}${path}`;
  } catch {
    return input.trim().toLowerCase();
  }
}
