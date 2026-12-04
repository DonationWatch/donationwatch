import type { TrackedCountry } from "@donationwatch/core/types/country";
import type { CountryConfig } from "@donationwatch/core/types/country-config";
import type { ReceiverId } from "@donationwatch/core/types/donation";
import type { ImageLocale } from "@donationwatch/core/utils/locales";
import type { BigDonor } from "@donationwatch/data/loader/biggest-donors";
import type { PartyYearStatsByYear } from "@donationwatch/data/loader/party-year-stats";
import type { JSX } from "react";

import crypto from "node:crypto";
import fsSync from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";
import { parentPort } from "node:worker_threads";

import type {
  PrecomputedDonorData,
  PrecomputedPartyData,
} from "./donation-index";
import type { CreateTranslator } from "./utils";

import { CountryPageImage } from "./images/country-page-image";
import { CountryYearsPageImage } from "./images/country-years-page-image";
import { DonorImage } from "./images/donor-image";
import { PartyPageImage } from "./images/party-page-image";
import { RootPageImage } from "./images/root-page-image";
import { countryImageCacheKey, rootCoverCacheKey } from "./og-cache";
import { createLocaleTranslator, renderOgSvg, toImage } from "./utils";

export type CountryRenderItem =
  | { kind: "cover"; relPath: string }
  | {
      kind: "donor";
      relPath: string;
      donor: BigDonor;
      precomputed: PrecomputedDonorData;
    }
  | {
      kind: "party";
      relPath: string;
      partyId: ReceiverId;
      precomputed: PrecomputedPartyData;
    }
  | { kind: "years"; relPath: string; years: string[] };

export interface RootTask {
  taskId: number;
  kind: "root";
  locale: ImageLocale;
  countryDatas: [TrackedCountry, CountryConfig, PartyYearStatsByYear][];
  outPath: string;
  cachedHash?: string;
  force: boolean;
}

export interface CountryBatchTask {
  taskId: number;
  kind: "country-batch";
  locale: ImageLocale;
  countryConfig: CountryConfig;
  yearSums: PartyYearStatsByYear;
  outDir: string;
  items: CountryRenderItem[];
  cachedHashes: Record<string, string>;
  force: boolean;
}

export type WorkerTask = RootTask | CountryBatchTask;

export interface TaskItemResult {
  cacheKey: string;
  absPath: string;
  hash: string;
  written: boolean;
}

export type WorkerResponse =
  | { taskId: number; results: TaskItemResult[] }
  | { taskId: number; error: string };

const translatorCache = new Map<ImageLocale, Promise<CreateTranslator>>();

const getTranslator = (locale: ImageLocale): Promise<CreateTranslator> => {
  let cached = translatorCache.get(locale);
  if (!cached) {
    cached = createLocaleTranslator(locale);
    translatorCache.set(locale, cached);
  }
  return cached;
};

const renderAndWriteIfChanged = async (
  element: JSX.Element,
  absPath: string,
  cacheKey: string,
  cachedHash: string | undefined,
  force: boolean,
): Promise<TaskItemResult> => {
  const svg = await renderOgSvg(element);
  const hash = crypto.createHash("sha256").update(svg).digest("hex");

  if (!force && cachedHash === hash && fsSync.existsSync(absPath)) {
    return { cacheKey, absPath, hash, written: false };
  }

  const png = toImage(svg);
  await fs.writeFile(absPath, png);
  return { cacheKey, absPath, hash, written: true };
};

const buildCountryElement = async (
  item: CountryRenderItem,
  locale: ImageLocale,
  getTranslations: CreateTranslator,
  countryConfig: CountryConfig,
  yearSums: PartyYearStatsByYear,
): Promise<JSX.Element> => {
  switch (item.kind) {
    case "cover":
      return CountryPageImage(locale, getTranslations, countryConfig, yearSums);
    case "donor":
      return DonorImage(
        locale,
        getTranslations,
        countryConfig,
        item.donor,
        item.precomputed,
      );
    case "party":
      return PartyPageImage(
        locale,
        getTranslations,
        countryConfig,
        item.partyId,
        item.precomputed,
      );
    case "years":
      return CountryYearsPageImage(
        locale,
        getTranslations,
        countryConfig,
        item.years,
        yearSums,
      );
  }
};

const handleTask = async (task: WorkerTask): Promise<TaskItemResult[]> => {
  const getTranslations = await getTranslator(task.locale);

  if (task.kind === "root") {
    const element = await RootPageImage(
      task.locale,
      getTranslations,
      task.countryDatas,
    );
    const result = await renderAndWriteIfChanged(
      element,
      task.outPath,
      rootCoverCacheKey(task.locale),
      task.cachedHash,
      task.force,
    );
    return [result];
  }

  const results: TaskItemResult[] = [];
  for (const item of task.items) {
    const element = await buildCountryElement(
      item,
      task.locale,
      getTranslations,
      task.countryConfig,
      task.yearSums,
    );
    const absPath = path.join(task.outDir, item.relPath);
    const cacheKey = countryImageCacheKey(
      task.locale,
      task.countryConfig.id,
      item.relPath,
    );
    const result = await renderAndWriteIfChanged(
      element,
      absPath,
      cacheKey,
      task.cachedHashes[item.relPath],
      task.force,
    );
    results.push(result);
  }
  return results;
};

if (parentPort) {
  const port = parentPort;
  port.on("message", (task: WorkerTask) => {
    void handleTask(task).then(
      (results) => {
        const response: WorkerResponse = { taskId: task.taskId, results };
        port.postMessage(response);
      },
      (err: unknown) => {
        const error =
          err instanceof Error ? (err.stack ?? err.message) : String(err);
        const response: WorkerResponse = { taskId: task.taskId, error };
        port.postMessage(response);
      },
    );
  });
}
