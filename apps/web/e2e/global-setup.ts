import type { FullConfig } from "@playwright/test";

import { DEFAULT_LOCALE } from "@donationwatch/core/utils/locales";
import { globSync } from "node:fs";
import path from "node:path";

/**
 * Warms up the dev server before any test runs.
 *
 * `next dev` compiles each route on first request. When parallel workers hit
 * cold routes at the same time, the compiles compete with the browsers for
 * CPU and tests time out (painful on small machines like a Raspberry Pi).
 * Requesting one URL per page route, one at a time, compiles everything
 * serially up front. On a production server (`next start`) this is cheap.
 *
 * `E2E_SKIP_WARMUP=1` skips it, for a run of one or two spec files where each
 * test compiling its own route is faster than compiling all of them.
 */

const APP_DIR = path.join(import.meta.dirname, "../src/app");

/** Sample value for each dynamic segment; compiling doesn't depend on it. */
const SEGMENT_SAMPLES: Record<string, string> = {
  locale: DEFAULT_LOCALE,
  country: "germany",
  years: "2023",
  partyId: "CSU",
  donorId: "warmup",
  donationId: "warmup",
};

const WARMUP_TIMEOUT_MS = 5 * 60 * 1000;

function pageRouteUrls(): string[] {
  return globSync("**/page.tsx", { cwd: APP_DIR }).map((file) => {
    const segments = path
      .dirname(file)
      .split(path.sep)
      .filter((segment) => segment !== ".")
      .map((segment) => {
        const param = /^\[(.+)\]$/.exec(segment)?.[1];
        if (!param) return segment;
        const sample = SEGMENT_SAMPLES[param];
        if (!sample) {
          throw new Error(
            `e2e warm-up: add a sample for route param [${param}] in e2e/global-setup.ts`,
          );
        }
        return sample;
      });
    return `/${segments.join("/")}`;
  });
}

async function warm(origin: string, url: string): Promise<void> {
  const response = await fetch(new URL(url, origin), {
    signal: AbortSignal.timeout(WARMUP_TIMEOUT_MS),
  });
  const html = await response.text();

  // Fetch the page's client chunks too, so their compile is done before tests.
  const scripts = html.matchAll(/<script[^>]+src="([^"]+)"/g);
  for (const [, src] of scripts) {
    if (src?.startsWith("/_next/")) {
      await fetch(new URL(src, origin), {
        signal: AbortSignal.timeout(WARMUP_TIMEOUT_MS),
      }).then((res) => res.arrayBuffer());
    }
  }
}

export default async function globalSetup(config: FullConfig): Promise<void> {
  if (process.env.E2E_SKIP_WARMUP) return;
  const baseURL = config.projects[0]?.use.baseURL;
  if (!baseURL) throw new Error("e2e warm-up: no baseURL configured");
  const { origin } = new URL(baseURL);

  const urls = [
    ...pageRouteUrls(),
    // not-found boundary
    `/${DEFAULT_LOCALE}/germany/warmup-not-found`,
  ];

  const startedAt = Date.now();
  for (const url of urls) {
    const routeStartedAt = Date.now();
    await warm(origin, url);
    const seconds = ((Date.now() - routeStartedAt) / 1000).toFixed(1);
    console.log(`warm-up ${url} (${seconds}s)`);
  }
  const total = ((Date.now() - startedAt) / 1000).toFixed(1);
  console.log(`warm-up: ${urls.length} routes in ${total}s`);
}
