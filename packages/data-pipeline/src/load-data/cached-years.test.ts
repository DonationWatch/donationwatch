import {
  DonationField,
  type Donation,
} from "@donationwatch/core/types/donation";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";

import type { DataLoader } from "./data-loader";

import { jsonAsTsModule } from "../utils";
import { EuLoader } from "./eu/eu-loader";
import { FrLoader } from "./fr/fr-loader";
import { GeLoader } from "./ge/ge-loader";
import { LtLoader } from "./lt/lt-loader";
import { LvLoader } from "./lv/lv-loader";
import { ZaLoader } from "./za/za-loader";

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), "dw-cached-years-"));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

/** Points a loader at a temp cache with these files and these published years. */
const setUp = <T extends DataLoader>(
  loader: T,
  cacheFiles: string[],
  publishedYears: string[],
): T => {
  const cacheDir = path.join(dir, "cache");
  const donationsDataPath = path.join(dir, "donations.ts");
  mkdirSync(cacheDir);
  for (const file of cacheFiles) writeFileSync(path.join(cacheDir, file), "x");
  const donations = publishedYears.map(
    (year) => ({ [DonationField.Date]: `${year}-05-01` }) as Partial<Donation>,
  );
  writeFileSync(donationsDataPath, jsonAsTsModule(JSON.stringify(donations)));
  return Object.assign(loader, { cacheDir, donationsDataPath });
};

describe("published years without a cache file", () => {
  test("lists the published years that the cache does not hold", async () => {
    const loader = setUp(
      new GeLoader(),
      ["donations-2023.json", "donations-2026.json"],
      ["2022", "2023", "2024", "2026"],
    );

    expect(await loader.publishedYearsWithoutCache()).toEqual(["2022", "2024"]);
  });

  test("ignores a year that has no published donations", async () => {
    // e.g. the register has not released the file of that year yet
    const loader = setUp(new GeLoader(), ["donations-2023.json"], ["2023"]);

    expect(await loader.publishedYearsWithoutCache()).toEqual([]);
  });

  test("Latvia needs the file of every donation type", async () => {
    const loader = setUp(
      new LvLoader(),
      [
        ...[1, 2, 4, 5].map((type) => `donations-2023-${type}.json`),
        "donations-2024-1.json",
      ],
      ["2023", "2024"],
    );

    expect(await loader.publishedYearsWithoutCache()).toEqual(["2024"]);
  });

  test("South Africa accepts a year with only some quarters", async () => {
    const loader = setUp(
      new ZaLoader(),
      ["donations-2026-1.xlsx"],
      ["2025", "2026"],
    );

    expect(await loader.publishedYearsWithoutCache()).toEqual(["2025"]);
  });

  test("the EU accepts either table, and years kept in code", async () => {
    const loader = setUp(
      new EuLoader(),
      ["parties-2023.xlsx", "foundations-2024.xlsx"],
      ["2020", "2023", "2024", "2025"],
    );

    expect(await loader.publishedYearsWithoutCache()).toEqual(["2025"]);
  });

  test("Lithuania accepts the export of all years", async () => {
    const loader = setUp(
      new LtLoader(),
      ["ziniarasciai.csv"],
      ["2023", "2024"],
    );

    expect(await loader.publishedYearsWithoutCache()).toEqual([]);
  });

  test("France looks for the file type of the year", async () => {
    // 2020 is read from xlsx, 2024 from csv
    const loader = setUp(
      new FrLoader(),
      ["donations-2020.xlsx", "donations-2024.xlsx"],
      ["2020", "2024"],
    );

    expect(await loader.publishedYearsWithoutCache()).toEqual(["2024"]);
  });
});
