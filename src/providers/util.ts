/** Provider-agnostic helpers. */

import type { SerpResult } from './types.js';

export function normaliseUrl(input: string): string {
  try {
    const url = new URL(input);
    const host = url.hostname.replace(/^www\./, '').toLowerCase();
    const path = url.pathname.replace(/\/+$/, '').toLowerCase();
    return `${host}${path}`;
  } catch {
    return input.trim().toLowerCase();
  }
}

/** Find our own position in a result set, or null when we are not in it. */
export function positionOf(results: SerpResult[], targetUrl: string): number | null {
  const target = normaliseUrl(targetUrl);
  for (const result of results) {
    if (normaliseUrl(result.url) === target) return result.position;
  }
  return null;
}

export const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
