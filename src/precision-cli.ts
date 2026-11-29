/**
 * Runs the precision harness against a labelled fixture and fails the process
 * when auto-accepted precision drops below the gate.
 *
 *   npm run precision
 *   npm run precision -- test/fixtures/matching-corpus.json
 */

import { readFileSync } from 'node:fs';

import { AUTO_PRECISION_GATE, evaluate, passesGate, type LabelledCase } from './precision.js';

const path = process.argv[2] ?? 'test/fixtures/matching-corpus.json';

function main(): void {
  const cases = JSON.parse(readFileSync(path, 'utf8')) as LabelledCase[];
  const report = evaluate(cases);

  console.log(`corpus      ${path}`);
  console.log(`cases       ${report.cases} (${report.expectedMatches} true matches)`);
  console.log(`predicted   ${report.predictedMatches}`);
  console.log(
    `precision   ${(report.precision * 100).toFixed(1)}%   recall ${(report.recall * 100).toFixed(1)}%`,
  );
  console.log('');

  console.log('tier  predicted  correct  precision');
  for (const stat of report.perTier) {
    const precision = stat.predicted === 0 ? 1 : stat.correct / stat.predicted;
    console.log(
      `  ${stat.tier}      ${String(stat.predicted).padStart(5)}    ${String(stat.correct).padStart(5)}    ${(precision * 100).toFixed(0)}%`,
    );
  }

  const gate = passesGate(report);
  console.log('');
  console.log(
    `auto-accepted precision (tiers 1-2)  ${(report.autoPrecision * 100).toFixed(1)}% over ${report.autoPredicted} pair(s)  gate ${(AUTO_PRECISION_GATE * 100).toFixed(0)}%  ${gate ? 'PASS' : 'FAIL'}`,
  );

  if (report.failures.length > 0) {
    console.log('\nfailures:');
    for (const failure of report.failures) {
      console.log(`  ${failure.expected ? 'missed' : 'wrong '}  ${failure.name}  ->  ${failure.got}`);
    }
  }

  if (!gate) process.exitCode = 1;
}

main();
