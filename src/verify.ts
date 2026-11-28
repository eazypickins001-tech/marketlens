/**
 * Live provider check. Reads .env and performs ONE real rank query.
 *
 *   npm run verify:ranks
 *   npm run verify:ranks -- "led bulb kigali" https://your-shop.rw/led-bulb
 */

import { createRankProvider, loadRankConfig } from './config.js';
import { positionOf } from './providers/util.js';

const keyword = process.argv[2] ?? 'led bulb kigali';
const target = process.argv[3] ?? '';

async function main(): Promise<void> {
  const config = loadRankConfig();
  const provider = createRankProvider(config);

  console.log(`provider: ${provider.name}  mode: ${provider.name === 'dataforseo' ? config.dataforseoMode : 'n/a'}`);
  console.log(`keyword:  ${keyword}  (${config.location})`);

  const started = Date.now();
  const results = await provider.fetchSerp({
    keyword,
    location: config.location,
    language: config.language,
    depth: 10,
  });
  const elapsed = Date.now() - started;

  console.log(`results:  ${results.length} in ${elapsed} ms`);
  for (const result of results.slice(0, 5)) {
    console.log(`  ${String(result.position).padStart(2)}  ${result.url}`);
  }

  if (target) {
    const position = positionOf(results, target);
    console.log(position === null ? `not in top results: ${target}` : `position of target: ${position}`);
  }
}

main().catch((error: unknown) => {
  const detail = error instanceof Error ? (error.stack ?? error.message) : String(error);
  console.error(`FAILED: ${detail || '(no message)'}`);
  process.exitCode = 1;
});
