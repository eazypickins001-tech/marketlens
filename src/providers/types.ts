/**
 * Provider interfaces (ADR-016).
 * A rank provider answers exactly one question: given a keyword, what ranks where.
 */

export interface SerpResult {
  url: string;
  position: number;
  title: string;
}

export interface SerpQuery {
  keyword: string;
  /** Human-readable market, e.g. "Rwanda". */
  location?: string;
  language?: string;
  /** Number of results to ask for. Keep 10: DataForSEO bills per 10 results. */
  depth?: number;
}

export interface SerpProvider {
  readonly name: string;
  fetchSerp(query: SerpQuery): Promise<SerpResult[]>;
}

export type Fetcher = typeof fetch;
