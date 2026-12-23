import assert from "node:assert";

import { QUEUED_STAGE, serveCountryWorker } from "./country-workers";
import { getLoader } from "./loaders";
import { timeout } from "./util";

/**
 * Loads a group of countries in a worker thread, so groups use separate CPU
 * cores and heaps. Started by `index.ts` via `runCountryWorkers`.
 */
export interface LoadWorkerInput {
  processYears: string[];
  loadYears: string[];
  fetchFromRemote: boolean;
  /** Fail when the cache has no data for a year with published donations. */
  requireCache: boolean;
  verbose: boolean;
}

await serveCountryWorker<LoadWorkerInput, void>(
  async (
    country,
    { processYears, loadYears, fetchFromRemote, requireCache, verbose },
    { reportStage, runExclusively },
  ) => {
    const loader = await getLoader(country);
    loader.onStageChange = reportStage;
    loader.resetLogs();

    try {
      if (fetchFromRemote) {
        loader.recordDebug(
          `Loading remote data for ${loader.countryCode} for years ${loadYears.join(", ")}`,
        );

        await loader.prepareCache();

        // Downloads mostly wait on the network, so countries download
        // concurrently, but each loads its years sequentially to avoid
        // overloading the remote servers.
        for (const year of loadYears) {
          try {
            loader.stage = `downloading ${year}`;
            await loader.loadYearDataToCache(year);
            // add some random delay to avoid hitting rate limits
            await timeout(500 + Math.random() * 5000);
          } catch (error) {
            loader.recordError(
              `Error loading ${loader.countryCode} year ${year}:`,
              error,
            );
          }
        }
      }

      if (requireCache) {
        const missing = await loader.publishedYearsWithoutCache();
        assert(
          missing.length === 0,
          `The cache has no data for ${missing.join(", ")}, so a rebuild would delete the published donations of these years. Fill the cache first: --years=all`,
        );
      }

      loader.stage = QUEUED_STAGE;
      await runExclusively(() => loader.run(processYears, loadYears));
      loader.flushLogs({ verbose });
    } catch (error) {
      loader.recordError(
        `Error executing loader for ${loader.countryCode}:`,
        error,
      );
      loader.flushLogs({ verbose, failed: true });
      throw error;
    }
  },
  { concurrent: true },
);
