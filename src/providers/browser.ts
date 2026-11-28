/**
 * Page fetching through a Chrome instance reached over CDP.
 *
 * The browser lives in `sockpuppetbrowser` on the Watch host; this client only
 * holds a websocket to it, so no browser binaries are installed locally.
 */

import { chromium } from 'playwright-core';

export interface FetchedPage {
  url: string;
  status: number;
  html: string;
  text: string;
}

export interface PageFetcher {
  fetch(url: string): Promise<FetchedPage>;
  close(): Promise<void>;
}

export interface CdpFetcherOptions {
  wsEndpoint: string;
  timeoutMs?: number;
  settleMs?: number;
}

export function isHttpOk(status: number): boolean {
  return status >= 200 && status < 300;
}

export async function createCdpFetcher(options: CdpFetcherOptions): Promise<PageFetcher> {
  const browser = await chromium.connectOverCDP(options.wsEndpoint);
  const context = await browser.newContext();
  const page = await context.newPage();
  const timeout = options.timeoutMs ?? 60_000;
  const settle = options.settleMs ?? 2_500;

  return {
    async fetch(url: string): Promise<FetchedPage> {
      const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout });
      await page.waitForTimeout(settle);
      const html = await page.content();
      const text = String(await page.evaluate('document.body ? document.body.innerText : ""'));
      return { url, status: response ? response.status() : 0, html, text };
    },
    async close(): Promise<void> {
      await context.close().catch(() => undefined);
      await browser.close().catch(() => undefined);
    },
  };
}
