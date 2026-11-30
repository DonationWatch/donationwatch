import type { Country } from "@donationwatch/core/utils/countries";
import type { ImageLocale } from "@donationwatch/core/utils/locales";

import { makeBrand } from "@donationwatch/core/utils/brand";
import { COUNTRIES } from "@donationwatch/core/utils/countries";
import { CONST_LOCALES } from "@donationwatch/core/utils/locales";
import { getPartyYearsSums } from "@donationwatch/data/loader/party-years-sums";
import { getCountryConfig } from "@donationwatch/data/queries/get-country-config";
import cp from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import type { TaskItemResult } from "./generate-images-worker";

import { WEB_PUBLIC_DIR } from "../paths";
import { buildCountryRenderItems } from "./country-items";
import {
  countryImageCacheKey,
  loadHashCache,
  pruneStaleCountryFiles,
  rootCoverCacheKey,
  saveHashCache,
} from "./og-cache";
import { WorkerPool } from "./worker-pool";

const OUT_DIR = path.join(WEB_PUBLIC_DIR, "thumbnails");
const WORKER_URL = new URL("./generate-images-worker.ts", import.meta.url);

const BATCH_SIZE = 30;
const OXIPNG_BATCH_SIZE = 2000;

const optimizeWrittenPngs = (writtenPaths: string[]): void => {
  for (let i = 0; i < writtenPaths.length; i += OXIPNG_BATCH_SIZE) {
    const batch = writtenPaths.slice(i, i + OXIPNG_BATCH_SIZE);
    cp.execFileSync("oxipng", ["-o", "2", "--strip", "safe", ...batch], {
      stdio: "inherit",
    });
  }
};

export interface GenerateOgImagesOptions {
  countries?: Country[];
  force?: boolean;
}

export const generateOgImages = async (
  options?: GenerateOgImagesOptions,
): Promise<void> => {
  const startTime = performance.now();
  const countries = options?.countries ?? [...COUNTRIES];
  const force =
    options?.force ??
    (process.env["FORCE"] === "true" || process.argv.includes("--force"));

  const hashCache = await loadHashCache();
  const locales = CONST_LOCALES.map((locale) => makeBrand<ImageLocale>(locale));

  await Promise.all(
    locales.flatMap((locale) => [
      fs.mkdir(path.join(OUT_DIR, locale), { recursive: true }),
      ...countries.flatMap((country) => {
        const countryDir = path.join(OUT_DIR, locale, country);
        return [
          fs.mkdir(path.join(countryDir, "parties"), { recursive: true }),
          fs.mkdir(path.join(countryDir, "years"), { recursive: true }),
          fs.mkdir(path.join(countryDir, "donors"), { recursive: true }),
        ];
      }),
    ]),
  );

  const workerCount = Math.max(1, os.availableParallelism());
  const pool = new WorkerPool(WORKER_URL, workerCount);
  const writtenPaths: string[] = [];
  let totalImages = 0;
  let skippedImages = 0;
  let prunedImages = 0;

  const recordResults = (results: TaskItemResult[]) => {
    for (const r of results) {
      totalImages += 1;
      hashCache[r.cacheKey] = r.hash;
      if (r.written) {
        writtenPaths.push(r.absPath);
      } else {
        skippedImages += 1;
      }
    }
  };

  try {
    const allCountries = [...COUNTRIES];
    const countryDatas = await Promise.all(
      allCountries.map((country) =>
        Promise.all([
          country,
          getCountryConfig(country),
          getPartyYearsSums(country),
        ]),
      ),
    );

    const rootPromise = Promise.all(
      locales.map((locale) => {
        const outPath = path.join(OUT_DIR, locale, "cover.png");
        return pool.run({
          kind: "root",
          locale,
          countryDatas,
          outPath,
          cachedHash: hashCache[rootCoverCacheKey(locale)],
          force,
        });
      }),
    );

    for (const country of countries) {
      const { countryConfig, yearSums, items } =
        await buildCountryRenderItems(country);
      const expectedRelPaths = new Set(items.map((item) => item.relPath));

      const batchPromises: Array<Promise<TaskItemResult[]>> = [];
      for (const locale of locales) {
        const countryDir = path.join(OUT_DIR, locale, country);
        const localeHashes: Record<string, string> = {};
        for (const item of items) {
          const cached =
            hashCache[countryImageCacheKey(locale, country, item.relPath)];
          if (cached) {
            localeHashes[item.relPath] = cached;
          }
        }

        for (let i = 0; i < items.length; i += BATCH_SIZE) {
          batchPromises.push(
            pool.run({
              kind: "country-batch",
              locale,
              countryConfig,
              yearSums,
              outDir: countryDir,
              items: items.slice(i, i + BATCH_SIZE),
              cachedHashes: localeHashes,
              force,
            }),
          );
        }
      }

      const countryResults = await Promise.all(batchPromises);
      for (const results of countryResults) {
        recordResults(results);
      }

      for (const locale of locales) {
        prunedImages += await pruneStaleCountryFiles(
          path.join(OUT_DIR, locale, country),
          locale,
          country,
          expectedRelPaths,
          hashCache,
        );
      }
    }

    const rootResults = await rootPromise;
    for (const results of rootResults) {
      recordResults(results);
    }
  } finally {
    await pool.close();
  }

  const renderElapsedSec = ((performance.now() - startTime) / 1000).toFixed(2);
  console.log(
    `Rendered ${writtenPaths.length} / ${totalImages} OG images across ${workerCount} workers in ${renderElapsedSec}s (${skippedImages} unchanged, ${prunedImages} pruned)`,
  );

  if (writtenPaths.length > 0) {
    const oxiStart = performance.now();
    optimizeWrittenPngs(writtenPaths);
    const oxiElapsedSec = ((performance.now() - oxiStart) / 1000).toFixed(2);
    console.log(
      `Optimized ${writtenPaths.length} PNGs with oxipng in ${oxiElapsedSec}s`,
    );
  }

  await saveHashCache(hashCache);
  const totalElapsedSec = ((performance.now() - startTime) / 1000).toFixed(2);
  console.log(`Total OG image generation time: ${totalElapsedSec}s`);
};

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  await generateOgImages();
}
