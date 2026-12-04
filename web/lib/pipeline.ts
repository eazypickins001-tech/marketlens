/**
 * Bridges the web app to the CLI pipeline.
 *
 * The pipeline stays the single source of truth: we write the tenant's inputs to
 * disk and run the same `brief.js` the operator runs by hand. Nothing about
 * parsing or matching is duplicated here.
 */

import { spawn } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { db } from './db';

export interface CompetitorInput {
  name: string;
  url: string;
}

export interface RunResult {
  ok: boolean;
  summary: string;
  durationMs: number;
}

export function countCatalogueRows(csv: string): number {
  const lines = csv.split(/\r?\n/).filter((line) => line.trim().length > 0);
  // The first non-empty line is the header.
  return Math.max(0, lines.length - 1);
}

export function appRoot(): string {
  return process.env.APP_ROOT ?? '/opt/marketlens/app';
}

export async function saveTenantInputs(
  tenantKey: string,
  csv: string,
  competitors: CompetitorInput[],
): Promise<{ cataloguePath: string; competitorsPath: string }> {
  const dir = join(appRoot(), 'data', tenantKey);
  await mkdir(dir, { recursive: true });

  const cataloguePath = join(dir, 'catalogue.csv');
  const competitorsPath = join(dir, 'competitors.json');

  await writeFile(cataloguePath, csv.endsWith('\n') ? csv : `${csv}\n`, 'utf8');
  await writeFile(
    competitorsPath,
    `${JSON.stringify(
      {
        tenantName: tenantKey,
        currency: process.env.DEFAULT_CURRENCY ?? 'RWF',
        competitors,
      },
      null,
      2,
    )}\n`,
    'utf8',
  );

  return { cataloguePath, competitorsPath };
}

/** Parses one competitor per line: "Name|url" or a bare url. */
export function parseCompetitors(input: string): CompetitorInput[] {
  const rows: CompetitorInput[] = [];
  const seen = new Set<string>();

  for (const raw of input.split('\n')) {
    const line = raw.trim();
    if (!line) continue;

    const [maybeName, maybeUrl] = line.includes('|') ? line.split('|') : ['', line];
    const url = (maybeUrl ?? '').trim();
    const name = (maybeName ?? '').trim();

    if (!/^https?:\/\//i.test(url)) return fail(`Not a URL: "${line}"`);
    if (seen.has(url)) continue;

    seen.add(url);
    rows.push({ name: name || hostOf(url), url });
  }

  if (rows.length === 0) fail('Add at least one competitor URL.');
  return rows;
}

function fail(message: string): never {
  throw new Error(message);
}

function hostOf(value: string): string {
  try {
    return new URL(value).hostname.replace(/^www\./, '');
  } catch {
    return value;
  }
}

/**
 * Runs the brief for one tenant and waits for it.
 *
 * Timeout is generous (3 minutes) because each source is rendered in Chrome.
 * A failure returns the tail of the output so the page can show something real
 * instead of "something went wrong".
 */
export async function runBrief(
  tenantKey: string,
  cataloguePath: string,
  competitorsPath: string,
  options: { email?: string } = {},
): Promise<RunResult> {
  const started = Date.now();

  return new Promise<RunResult>((resolve) => {
    const tenantDir = join(appRoot(), 'data', tenantKey);
    const outPath = join(tenantDir, 'brief.html');
    const sourcesPath = join(tenantDir, 'sources.json');

    const args = [
      '--env-file=.env',
      'dist/src/brief.js',
      cataloguePath,
      competitorsPath,
      '--tenant',
      tenantKey,
      '--out',
      outPath,
      '--sources',
      sourcesPath,
      ...(options.email ? ['--email', options.email] : []),
    ];

    const child = spawn(process.execPath, args, { cwd: appRoot() });

    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => {
      stdout += String(chunk);
    });
    child.stderr.on('data', (chunk) => {
      stderr += String(chunk);
    });

    const timer = setTimeout(() => child.kill('SIGKILL'), 180_000);

    child.on('error', (error) => {
      clearTimeout(timer);
      resolve({ ok: false, summary: error.message, durationMs: Date.now() - started });
    });

    child.on('close', async (code) => {
      clearTimeout(timer);
      const text = (stdout.trim() || stderr.trim()).split('\n').slice(-6).join('\n');

      if (code === 0) {
        try {
          const html = await readFile(outPath, 'utf8');
          await db().query(
            `INSERT INTO web_brief (tenant_key, html, summary) VALUES ($1, $2, $3)`,
            [tenantKey, html, text.slice(0, 1000)],
          );
        } catch {
          // The brief is still on disk and the run succeeded; history is a bonus.
        }
      }

      resolve({ ok: code === 0, summary: text, durationMs: Date.now() - started });
    });
  });
}
