/**
 * Configuration and provider selection (ADR-016).
 * Everything is read from the environment; nothing is hardcoded.
 */

import { createDataForSeoProvider } from './providers/dataforseo.js';
import { createSerperProvider } from './providers/serper.js';
import type { Fetcher, SerpProvider } from './providers/types.js';

export type RankProviderName = 'serper' | 'dataforseo';

export interface RankConfig {
  provider: RankProviderName;
  location: string;
  language: string;
  serperApiKey?: string;
  dataforseoLogin?: string;
  dataforseoPassword?: string;
  dataforseoMode: 'live' | 'queue';
}

export function loadRankConfig(env: NodeJS.ProcessEnv = process.env): RankConfig {
  const raw = (env.RANK_PROVIDER ?? 'serper').toLowerCase();
  if (raw !== 'serper' && raw !== 'dataforseo') {
    throw new Error(`RANK_PROVIDER must be "serper" or "dataforseo", got "${raw}"`);
  }

  const mode = (env.DATAFORSEO_MODE ?? 'queue').toLowerCase();
  if (mode !== 'live' && mode !== 'queue') {
    throw new Error(`DATAFORSEO_MODE must be "live" or "queue", got "${mode}"`);
  }

  return {
    provider: raw,
    location: env.RANK_LOCATION ?? 'Rwanda',
    language: env.RANK_LANGUAGE ?? 'en',
    serperApiKey: env.SERPER_API_KEY,
    dataforseoLogin: env.DATAFORSEO_LOGIN,
    dataforseoPassword: env.DATAFORSEO_PASSWORD,
    dataforseoMode: mode,
  };
}

export function createRankProvider(config: RankConfig, fetchImpl?: Fetcher): SerpProvider {
  if (config.provider === 'serper') {
    if (!config.serperApiKey) throw new Error('RANK_PROVIDER=serper but SERPER_API_KEY is empty');
    return createSerperProvider({
      apiKey: config.serperApiKey,
      ...(fetchImpl ? { fetchImpl } : {}),
    });
  }

  if (!config.dataforseoLogin || !config.dataforseoPassword) {
    throw new Error('RANK_PROVIDER=dataforseo but DATAFORSEO_LOGIN/DATAFORSEO_PASSWORD are empty');
  }
  return createDataForSeoProvider({
    login: config.dataforseoLogin,
    password: config.dataforseoPassword,
    mode: config.dataforseoMode,
    ...(fetchImpl ? { fetchImpl } : {}),
  });
}
