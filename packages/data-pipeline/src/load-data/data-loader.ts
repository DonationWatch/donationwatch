import type {
  TrackedCountry,
  TrackedCountryCode,
} from "@donationwatch/core/types/country";
import type { CountryConfig } from "@donationwatch/core/types/country-config";
import type {
  Donation,
  ExtractedDonationAddress,
  ReceiverId,
} from "@donationwatch/core/types/donation";
import type { DonorMetaSource } from "@donationwatch/core/types/donor";
import type { Party } from "@donationwatch/core/types/party";
import type {
  AnonymizedDonorEntry,
  TransparencyData,
} from "@donationwatch/core/types/transparency";

import {
  DonationType,
  AddressField,
  DonationField,
} from "@donationwatch/core/types/donation";
import { DonorType } from "@donationwatch/core/types/donor";
import { PartyField } from "@donationwatch/core/types/party";
import {
  assertNonEmptyArray,
  firstItem,
  lastItem,
} from "@donationwatch/core/utils/array";
import {
  ANONYMIZED_DONOR_KEYWORD,
  REDACTED_DONOR_KEYWORD,
} from "@donationwatch/core/utils/config";
import { COUNTRY_CONFIG } from "@donationwatch/core/utils/country-config";
import {
  currentYear,
  donationYear,
  fillYears,
  isYearOnlyDate,
} from "@donationwatch/core/utils/date";
import { Features, hasFeature } from "@donationwatch/core/utils/features";
import { donationDateSorter } from "@donationwatch/core/utils/sort";
import assert from "assert";
import fs, { constants } from "fs/promises";
import { createHash } from "node:crypto";
import { format } from "node:util";
import path from "path";

import { DATA_COUNTRIES_DIR, TASK_DATA_DIR } from "../paths";
import {
  jsonAsTsModule,
  jsonAsTsModuleWithType,
  parseJsonTsModule,
  writeIfChanged,
} from "../utils";
import { assertUniqueEntityIds, assignDuplicateIndexes } from "./entity-ids";
import {
  assertNoDuplicateIds,
  exists,
  generatePartyColor,
  RANDOM_COLOR_MARKER,
} from "./util";

export interface PartyConfig {
  color: `#${string}`;
  code: Uppercase<string>;
  short: string;
  name: string;
  abbr?: string;
  wiki?: number;
}

export type ExtractedYearData = Omit<
  Donation,
  DonationField.Id | DonationField.Address
> & {
  idx: string;
  [DonationField.Address]: ExtractedDonationAddress;
  [DonationField.Id]?: string;
};

/**
 * Bag of data that's going to be written to the filesystem.
 */
export interface ProcessedDonationData {
  donations: Donation[];
  parties: Party[];
  countryConfig: CountryConfig;
  transparencyData: TransparencyData;
  donorMeta: DonorMetaSource;
}

/**
 * Wraps a pure string function with a cache. Donor, receiver and date strings
 * repeat heavily across donations, so this skips most of the regex and
 * unicode-normalization work in large datasets.
 */
const memoizeString = (
  fn: (input: string) => string,
): ((input: string) => string) => {
  const cache = new Map<string, string>();
  return (input) => {
    const cached = cache.get(input);
    if (cached !== undefined) return cached;
    const value = fn(input);
    cache.set(input, value);
    return value;
  };
};

interface DonationTotals {
  count: number;
  sum: number;
  focusCount: number;
  focusSum: number;
}

const donationTotals = (
  donations: Donation[],
  focusYears: Set<string>,
): DonationTotals => {
  const totals: DonationTotals = {
    count: 0,
    sum: 0,
    focusCount: 0,
    focusSum: 0,
  };
  for (const d of donations) {
    totals.count++;
    totals.sum += d[DonationField.Amount];
    if (focusYears.has(donationYear(d))) {
      totals.focusCount++;
      totals.focusSum += d[DonationField.Amount];
    }
  }
  return totals;
};

const applyDonorReceiverFilters = (
  name: string,
  filters: RegExp[],
): boolean => {
  if (!filters.length) return true;

  for (const filter of filters) {
    if (filter.test(name)) return false;
  }

  return true;
};

export abstract class DataLoader {
  /**
   * Define the parties relevant for the country.
   * The key should match the receiver field in the extracted data, and the value should contain the party metadata including the code which will be used in the final data.
   */
  abstract parties: Record<string, PartyConfig>;
  /**
   * Define any donor metadata such as relations between donors that should be included in the final data.
   * This is optional but can be useful for enriching the data with additional information that is not directly available in the extracted year data.
   */
  public abstract donorMeta: DonorMetaSource;

  /**
   * Return the path to the cache file for a given year.
   * This is used to store the raw extracted data for each year, so that it can be reused in subsequent runs without needing to re-extract from the original source.
   */
  abstract cacheFile(year: string): string;

  /**
   * Load the data for a given year into the cache.
   * This typically involves downloading or reading the raw data from the original source, extracting the relevant information, and writing it to the cache file defined by `cacheFile(year)`.
   */
  abstract loadYearDataToCache(year: string): Promise<void>;

  /**
   * Extract the relevant donation data for a given year from the cache.
   */
  abstract extractYearData(year: string): Promise<ExtractedYearData[]>;

  protected anonymizedDonors: string[] = [];
  protected anonymizedDonorRecords: Array<{
    name: string;
    actionedOn?: string;
  }> = [];

  private logBuffer: Array<{
    level: "debug" | "warn" | "error";
    message: string;
  }> = [];
  private summaryLines: string[] = [];
  private skippedBelowThresholdCount = 0;

  protected readonly log = (...args: unknown[]): void => {
    this.logBuffer.push({ level: "debug", message: format(...args) });
  };
  protected readonly warn = (...args: unknown[]): void => {
    this.logBuffer.push({ level: "warn", message: format(...args) });
  };
  protected readonly error = (...args: unknown[]): void => {
    this.logBuffer.push({ level: "error", message: format(...args) });
  };

  /** Called whenever `stage` changes, for live progress output. */
  public onStageChange?: (stage: string) => void;
  private currentStage = "idle";

  /** What `run` (or the CLI) is currently doing. */
  public get stage(): string {
    return this.currentStage;
  }
  public set stage(stage: string) {
    this.currentStage = stage;
    this.onStageChange?.(stage);
  }

  public resetLogs(): void {
    this.logBuffer = [];
    this.summaryLines = [];
    this.skippedBelowThresholdCount = 0;
  }

  public recordDebug(...args: unknown[]): void {
    this.log(...args);
  }

  public recordError(...args: unknown[]): void {
    this.error(...args);
  }

  public flushLogs(
    options: { verbose?: boolean; failed?: boolean } = {},
  ): void {
    const { verbose = false, failed = false } = options;
    const debugEntries = this.logBuffer.filter((e) => e.level === "debug");
    const warnErrorEntries = this.logBuffer.filter((e) => e.level !== "debug");

    const lines: string[] = [];
    if (failed) {
      lines.push(
        `\n=== Rebuild Failed: ${this.countryCode} (${this.country}) ===`,
      );
      const tail = verbose ? debugEntries : debugEntries.slice(-10);
      for (const entry of tail) {
        lines.push(`  [debug] ${entry.message}`);
      }
      for (const entry of warnErrorEntries) {
        lines.push(`  [${entry.level}] ${entry.message}`);
      }
    } else {
      if (this.summaryLines.length > 0) {
        lines.push(...this.summaryLines);
      } else {
        lines.push(`\n=== ${this.countryCode} (${this.country}) ===`);
      }
      for (const entry of warnErrorEntries) {
        lines.push(`  [${entry.level}] ${entry.message}`);
      }
      if (verbose && debugEntries.length > 0) {
        lines.push(`Debug log (${debugEntries.length} lines):`);
        for (const entry of debugEntries) {
          lines.push(`  [${this.countryCode}] ${entry.message}`);
        }
      } else if (debugEntries.length > 0) {
        lines.push(
          `(${debugEntries.length} debug lines suppressed; pass --verbose to show)`,
        );
      }
    }

    if (lines.length === 0) return;
    const output = `${lines.join("\n")}\n`;
    if (failed) {
      console.error(output);
    } else {
      console.log(output);
    }
  }

  protected readonly cacheDir: string;
  protected readonly minimumProcessedYear: string;

  private readonly dataDir: string;
  private readonly taskDataDir: string;
  private readonly donationsDataPath: string;
  private readonly transparencyDataPath: string;
  private readonly donorMetaPath: string;
  private readonly countryConfigPath: string;
  private readonly partiesDataPath: string;
  private readonly buildMetaPath: string;
  protected readonly anonymizedDonorsPath: string;

  protected constructor(
    public countryCode: TrackedCountryCode,
    protected country: TrackedCountry,
  ) {
    this.minimumProcessedYear = COUNTRY_CONFIG[country].minYear;
    this.cacheDir = path.join(
      import.meta.dirname,
      countryCode.toLowerCase(),
      ".donations-cache",
    );
    this.dataDir = path.join(DATA_COUNTRIES_DIR, country);
    this.taskDataDir = path.join(TASK_DATA_DIR, countryCode.toLowerCase());

    this.donationsDataPath = path.join(this.taskDataDir, "donations.ts");
    this.donorMetaPath = path.join(this.taskDataDir, "donor-meta.ts");
    this.transparencyDataPath = path.join(this.taskDataDir, "transparency.ts");

    this.countryConfigPath = path.join(this.dataDir, "country-config.ts");
    this.partiesDataPath = path.join(this.dataDir, "parties.ts");
    this.buildMetaPath = path.join(this.dataDir, "build.ts");

    this.anonymizedDonorsPath = path.join(
      import.meta.dirname,
      countryCode.toLowerCase(),
      "anonymized-donors.json",
    );
  }

  private redactedDonorCount = 0;
  protected redactDonor(suffix: string = this.countryCode): string {
    return `${REDACTED_DONOR_KEYWORD}${suffix}${++this.redactedDonorCount}`;
  }

  private generateDonorKey(donor: string): string {
    return donor
      .replace(/[^\p{L}\p{N}]/gu, "")
      .replace(/\./g, "")
      .toUpperCase();
  }

  /**
   * The key under which `processYearData` merges the spellings of one donor.
   * Use it when rows must be matched by donor before processing.
   */
  protected donorMergeKey(
    donor: string,
    address: ExtractedDonationAddress,
  ): string {
    return this.generateDonorKey(
      this.preNormalizeDonor(
        this.normalizeDonor(this.preNormalizeDonor(donor), address),
      ),
    );
  }

  // This is mostly a non-destructive normalization
  private preNormalizeDonor(donor: string): string {
    return (
      donor
        .trim()
        // remove leading and trailing " if exists
        .replace(/^"(.+)"$/, "$1")
        // remove trailing comma
        .replace(/,$/, "")
        // remove duplicate spaces
        .replace(/\s+/g, " ")
        // trim again
        .trim()
        // normalize unicode
        .normalize("NFKC")
    );
  }

  // This is mostly a non-destructive normalization
  private preNormalizeReceiver(receiver: string): string {
    return (
      receiver
        .trim()
        // remove leading and trailing " if exists
        .replace(/^"(.+)"$/, "$1")
        // remove trailing comma
        .replace(/,$/, "")
        // remove duplicate spaces
        .replace(/\s+/g, " ")
        // trim again
        .trim()
        // normalize unicode
        .normalize("NFKC")
    );
  }

  private activeNormalizeDonor?: (donor: string) => string;

  private normalizeDonorBase(donor: string): string {
    return (
      donor
        .trim()
        // remove leading and trailing " if exists
        .replace(/^"(.+)"$/, "$1")
        // remove trailing comma
        .replace(/,$/, "")
        // remove duplicate spaces
        .replace(/\s+/g, " ")
        // normalize unicode
        .normalize("NFKC")
    );
  }

  protected normalizeDonor(
    donor: string,
    // oxlint-disable-next-line @typescript-eslint/no-unused-vars
    _address: ExtractedDonationAddress,
  ): string {
    return this.activeNormalizeDonor
      ? this.activeNormalizeDonor(donor)
      : this.normalizeDonorBase(donor);
  }

  /**
   * Donor names from the source that no extracted row carries, for the list of
   * normalized donors in the transparency data. Override when a loader merges
   * several source rows into one row (the German annual lists), so every
   * merged spelling is still listed.
   */
  protected mergedDonorNames(): Iterable<
    [name: string, address: ExtractedDonationAddress]
  > {
    return [];
  }

  protected normalizeReceiver(receiver: string): string {
    return receiver.normalize("NFKC").trim();
  }

  /**
   * The receiver name to publish in the transparency data's normalized
   * receivers. Override when a loader uses internal receiver keys that differ
   * from the name in the source data.
   */
  protected publishedReceiverName(receiver: string): string {
    return receiver;
  }

  protected normalizeIsoDate(isoString: string) {
    const [year, month, day] = isoString.split("-");

    return [
      year.substring(0, 4),
      month.substring(0, 2).padStart(2, "0"),
      day.substring(0, 2).padStart(2, "0"),
    ].join("-") as `${number}-${number}-${number}`;
  }

  /**
   * Whether `processYearData` will drop a donation of this amount. Streaming
   * loaders with very large sources can call this to discard rows early and
   * keep memory bounded; the result is the same either way.
   */
  protected isBelowPublicDonationThreshold(amount: number): boolean {
    return (
      Math.abs(amount) < COUNTRY_CONFIG[this.country].minPublicDonationAmount
    );
  }

  /**
   * Whether a row below `minPublicDonationAmount` is still published. Override
   * for rows that are one part of a published total above the threshold (for
   * example the undated remainder of a German annual total).
   */
  // oxlint-disable-next-line @typescript-eslint/no-unused-vars
  protected keepBelowThreshold(_donation: ExtractedYearData): boolean {
    return false;
  }

  protected partyId(party: string): string {
    return party.replace(/[^a-zA-Z0-9]/g, "");
  }

  protected partyConfig(party: string): PartyConfig {
    assert(this.parties[party], `Unknown party ${party}`);
    return this.parties[party];
  }

  public async prepareCache(): Promise<void> {
    await fs.mkdir(this.cacheDir, { recursive: true });
  }

  /**
   * Whether the cache holds the source data of a year. Override when a loader
   * does not keep a year in `cacheFile(year)` alone.
   */
  protected async hasCachedYear(year: string): Promise<boolean> {
    return exists(this.cacheFile(year));
  }

  /**
   * The years with published donations that the cache does not hold. A rebuild
   * reads every year from the cache, so it would delete these donations.
   */
  public async publishedYearsWithoutCache(): Promise<string[]> {
    const donations = parseJsonTsModule<Donation[]>(
      await fs.readFile(this.donationsDataPath, "utf8"),
    );
    const missing: string[] = [];
    for (const year of [...new Set(donations.map(donationYear))].toSorted()) {
      if (!(await this.hasCachedYear(year))) missing.push(year);
    }
    return missing;
  }

  protected async cachedYearData(
    year: string,
    encoding: BufferEncoding = "utf8",
  ): Promise<string> {
    this.log("Reading cache file", year);
    let cached = "";
    try {
      cached = await fs.readFile(this.cacheFile(year), { encoding });
    } catch (error) {
      this.log("Error reading cache file", year, error);
      return "";
    }

    return cached;
  }

  /**
   * Caches the result of an expensive extraction from a large raw source file
   * in the cache dir. The cache is reused only while the source file (size and
   * modification time), the country's year/amount thresholds and the given
   * code files are all unchanged, so editing extraction code invalidates it.
   *
   * Log output produced while extracting is not replayed on a cache hit.
   */
  protected async cachedExtract(
    name: string,
    sourceFile: string,
    codeFiles: string[],
    extract: () => Promise<ExtractedYearData[]>,
  ): Promise<ExtractedYearData[]> {
    const extractFile = path.join(this.cacheDir, `${name}.json`);
    const sourceStat = await fs.stat(sourceFile);
    const codeHash = createHash("sha1");
    for (const file of codeFiles) {
      codeHash.update(await fs.readFile(file));
    }
    const key = JSON.stringify({
      size: sourceStat.size,
      mtimeMs: sourceStat.mtimeMs,
      code: codeHash.digest("hex"),
      minYear: this.minimumProcessedYear,
      minAmount: COUNTRY_CONFIG[this.country].minPublicDonationAmount,
    });

    try {
      const cached = JSON.parse(await fs.readFile(extractFile, "utf8")) as {
        key: string;
        records: ExtractedYearData[];
      };
      if (cached.key === key && Array.isArray(cached.records)) {
        this.log(`Using cached extract ${name}.json`);
        for (const record of cached.records) {
          // JSON stores NaN as null; restore it so sums behave the same
          if (record[DonationField.Amount] === null) {
            record[DonationField.Amount] = NaN;
          }
        }
        return cached.records;
      }
      this.log(`Cached extract ${name}.json is stale, extracting again`);
    } catch {
      // no usable cached extract
    }

    const records = await extract();
    // write to a temp file first so an interrupted run can't leave a partial cache
    const tempFile = `${extractFile}.${process.pid}.tmp`;
    await fs.writeFile(tempFile, JSON.stringify({ key, records }));
    await fs.rename(tempFile, extractFile);
    return records;
  }

  /**
   * Runs once on the extracted data of all years, before processing. Use it
   * for cross-year checks that are too expensive to repeat for every year.
   */
  protected async afterExtract(
    // oxlint-disable-next-line @typescript-eslint/no-unused-vars
    _extractedData: ExtractedYearData[],
  ): Promise<void> {}

  private async extractAllYearData(
    years: string[],
  ): Promise<ExtractedYearData[]> {
    // One year at a time, in order: extraction is CPU-bound, so running years
    // concurrently gains nothing, and loaders keep state across years (e.g. the
    // redacted-donor counter) that must not depend on which year finishes first.
    const data: ExtractedYearData[][] = [];
    for (const year of years) {
      try {
        data.push(await this.extractYearData(year));
      } catch (error) {
        this.error("Error extracting data for year", year, error);
      }
    }
    return data.flat();
  }

  /**
   * Process extracted year data into donation data ready for writing.
   */
  public processYearData(
    extractedData: ExtractedYearData[],
  ): ProcessedDonationData {
    const countrySourceConfig = COUNTRY_CONFIG[this.country];
    const parties = new Set<string>([]);
    const partySums: Record<string, number> = {};
    const partyYears: Record<string, Set<string>> = {};

    const hasDonationType = hasFeature(
      countrySourceConfig,
      Features.DonationType,
    );
    const hasDonorType = hasFeature(countrySourceConfig, Features.DonorType);

    let extractedDonations = extractedData
      .filter((d) => {
        // Filter out donations before minimumProcessedYear
        if (donationYear(d) < this.minimumProcessedYear) return false;

        // Filter out lower than minPublicDonationAmount
        // Uses absolute value to also filter out negative donations below the threshold
        if (
          this.isBelowPublicDonationThreshold(d[DonationField.Amount]) &&
          !this.keepBelowThreshold(d)
        ) {
          return false;
        }

        return true;
      })
      .toSorted(donationDateSorter);

    const filteredOutDonors = new Set<string>();
    const filteredOutReceivers = new Set<string>();
    const donorFiltersRegex = (countrySourceConfig.donorFilters ?? []).map(
      (filter) => new RegExp(filter, "i"),
    );
    const receiverFilterRegex = (countrySourceConfig.receiverFilters ?? []).map(
      (filter) => new RegExp(filter, "i"),
    );

    const normalizedReceivers: Record<string, Set<string>> = {};

    const preNormalizeReceiver = memoizeString((receiver) =>
      this.preNormalizeReceiver(receiver),
    );
    const normalizeReceiver = memoizeString((receiver) =>
      this.normalizeReceiver(receiver),
    );
    const preNormalizeDonorCache = new Map<string, string>();
    const preNormalizeDonor = (donor: string): string => {
      const cached = preNormalizeDonorCache.get(donor);
      if (cached !== undefined) return cached;
      const value = this.preNormalizeDonor(donor);
      preNormalizeDonorCache.set(donor, value);
      // Seed already-normalized values as fixed points so `super.normalizeDonor`
      // hits the cache on first sight without re-running regexes + NFKC.
      if (!/^\s|\s$|^".+"$|,$|\s{2}|[^\S ]/.test(value)) {
        preNormalizeDonorCache.set(value, value);
      }
      return value;
    };
    const generateDonorKey = memoizeString((donor) =>
      this.generateDonorKey(donor),
    );
    const normalizeIsoDate = memoizeString((date) =>
      this.normalizeIsoDate(date),
    );
    const validDates = new Set<string>();

    {
      // normalize receiver names
      extractedDonations.forEach((extracted) => {
        const preNormalized = preNormalizeReceiver(
          extracted[DonationField.Receiver],
        );
        const normalized = normalizeReceiver(preNormalized);

        normalizedReceivers[normalized] ??= new Set();
        if (preNormalized !== normalized) {
          normalizedReceivers[normalized].add(
            this.publishedReceiverName(preNormalized),
          );
        }

        extracted[DonationField.Receiver] = normalized as ReceiverId;
      });
    }

    {
      // Cancel out matched +X / -X anonymous (blank donor name) refund pairs per receiver
      const positiveBlankByReceiverAndAmount = new Map<
        string,
        ExtractedYearData[]
      >();
      const cancelledBlankDonations = new Set<ExtractedYearData>();

      for (const donation of extractedDonations) {
        if (donation[DonationField.DonorName]?.trim()) continue;
        const amount = donation[DonationField.Amount];
        if (amount > 0) {
          const key = `${donation[DonationField.Receiver]}|${amount}`;
          const list = positiveBlankByReceiverAndAmount.get(key) ?? [];
          list.push(donation);
          positiveBlankByReceiverAndAmount.set(key, list);
        }
      }

      for (const donation of extractedDonations) {
        if (donation[DonationField.DonorName]?.trim()) continue;
        const amount = donation[DonationField.Amount];
        if (amount < 0) {
          const key = `${donation[DonationField.Receiver]}|${-amount}`;
          const list = positiveBlankByReceiverAndAmount.get(key);
          const matchedPositive = list?.shift();
          if (matchedPositive) {
            cancelledBlankDonations.add(matchedPositive);
            cancelledBlankDonations.add(donation);
          }
        }
      }

      if (cancelledBlankDonations.size > 0) {
        extractedDonations = extractedDonations.filter(
          (d) => !cancelledBlankDonations.has(d),
        );
      }
    }

    {
      // remove donors where the sum donated is negative/zero
      // This is required because some countries report seem to do refunds as negative donations
      const preDonorSums = extractedDonations.reduce<Record<string, number>>(
        (acc, donation) => {
          acc[donation[DonationField.DonorName]] ??= 0;
          acc[donation[DonationField.DonorName]] +=
            donation[DonationField.Amount];
          return acc;
        },
        {},
      );
      extractedDonations = extractedDonations.filter(
        (d) => preDonorSums[d[DonationField.DonorName]] > 0,
      );
    }

    {
      // remove donations where the party in sum received more than minimumPartySum
      const prePartySums = extractedDonations.reduce<Record<string, number>>(
        (acc, donation) => {
          acc[donation[DonationField.Receiver]] ??= 0;
          acc[donation[DonationField.Receiver]] +=
            donation[DonationField.Amount];
          return acc;
        },
        {},
      );
      extractedDonations = extractedDonations
        .filter((d) => prePartySums[d[DonationField.Receiver]] >= 0)
        .filter((d) => {
          const receiver = d[DonationField.Receiver];

          // filter if ignored receiver
          if (!applyDonorReceiverFilters(receiver, receiverFilterRegex)) {
            filteredOutReceivers.add(receiver);
            return false;
          }
          return true;
        });
    }

    const yearDonations: Record<string, Donation[]> = {};
    const yearsSet = new Set<string>([currentYear()]);
    const donations: Donation[] = [];

    const donorMappings: Record<string, string> = {};
    const normalizedDonors: Record<string, string[]> = {};

    const foundDonorTypes = new Set<DonorType>();
    const foundDonationTypes = new Set<DonationType>();

    this.activeNormalizeDonor = preNormalizeDonor;
    try {
      this.expectNoUnknownParties(
        extractedDonations,
        donorFiltersRegex,
      ).forEach((extracted) => {
        // One shallow copy per row: it becomes the final donation below.
        const { idx, ...extractedDonation } = extracted;

        // normalize name
        extractedDonation[DonationField.DonorName] = preNormalizeDonor(
          extractedDonation[DonationField.DonorName],
        );
        const normalizedDonorName = preNormalizeDonor(
          this.normalizeDonor(
            extractedDonation[DonationField.DonorName],
            extractedDonation[DonationField.Address],
          ),
        );
        const donorName = normalizedDonorName || this.redactDonor();
        if (!normalizedDonorName) {
          extractedDonation[DonationField.DonorName] = donorName;
        }

        // filter if ignored donor
        if (!applyDonorReceiverFilters(donorName, donorFiltersRegex)) {
          filteredOutDonors.add(donorName);
          return;
        }

        const extractedYear = donationYear(extracted);
        parties.add(extracted[DonationField.Receiver]);
        yearsSet.add(extractedYear);

        partySums[extracted[DonationField.Receiver]] ??= 0;
        partySums[extracted[DonationField.Receiver]] +=
          extracted[DonationField.Amount];
        partyYears[extracted[DonationField.Receiver]] ??= new Set();
        partyYears[extracted[DonationField.Receiver]].add(extractedYear);

        const donorKey = generateDonorKey(donorName);
        const knownDonorName = donorMappings[donorKey] ?? donorName;
        donorMappings[donorKey] = knownDonorName;

        if (donorMappings[donorKey] !== donorName) {
          normalizedDonors[knownDonorName] ??= [];
          if (
            !normalizedDonors[knownDonorName].includes(
              extractedDonation[DonationField.DonorName],
            )
          ) {
            normalizedDonors[knownDonorName].push(
              extractedDonation[DonationField.DonorName],
            );
          }
        } else if (donorName !== extractedDonation[DonationField.DonorName]) {
          normalizedDonors[knownDonorName] ??= [];
          if (
            !normalizedDonors[knownDonorName].includes(
              extractedDonation[DonationField.DonorName],
            )
          ) {
            normalizedDonors[knownDonorName].push(
              extractedDonation[DonationField.DonorName],
            );
          }
        }

        if (hasDonationType) {
          foundDonationTypes.add(
            extractedDonation[DonationField.DonationType] ?? DonationType.Money,
          );
        }
        if (hasDonorType) {
          foundDonorTypes.add(
            extractedDonation[DonationField.DonorType] ?? DonorType.Other,
          );
        }

        // Reuse the rest copy instead of spreading it into a second object.
        // Integer keys serialize in ascending order, so the output is unchanged.
        const extractedAddress = extractedDonation[DonationField.Address];
        const donation = extractedDonation as unknown as Donation;
        // we use -1 as a placeholder for the id, we will generate them later
        if (!Object.hasOwn(donation, DonationField.Id)) {
          donation[DonationField.Id] = "-1";
        }
        donation[DonationField.DonorName] = knownDonorName;
        donation[DonationField.Receiver] = this.partyConfig(
          extractedDonation[DonationField.Receiver],
        ).code as ReceiverId;
        donation[DonationField.Address] = {
          [AddressField.Country]: extractedAddress[AddressField.Country],
          [AddressField.State]: extractedAddress[AddressField.State],
        };

        // if state is missing, only keep country in the address
        if (!donation[DonationField.Address][AddressField.State]) {
          delete donation[DonationField.Address][AddressField.State];
        }

        // normalize date if needed
        if (!isYearOnlyDate(donation[DonationField.Date])) {
          donation[DonationField.Date] = normalizeIsoDate(
            donation[DonationField.Date],
          );
        }

        // check if date is actually a valid date
        if (!validDates.has(donation[DonationField.Date])) {
          const date = new Date(donation[DonationField.Date]);
          assert(
            !isNaN(date.getTime()),
            `Date is valid: ${donation[DonationField.Date]} (${date.getTime()})`,
          );
          validDates.add(donation[DonationField.Date]);
        }

        yearDonations[extractedYear] ??= [];
        yearDonations[extractedYear].push(donation);
        donations.push(donation);
      });

      // Source spellings that a loader merged before extraction: listed like
      // the others, when their donor is published.
      for (const [name, address] of this.mergedDonorNames()) {
        const sourceName = preNormalizeDonor(name);
        const knownDonorName =
          donorMappings[
            generateDonorKey(
              preNormalizeDonor(this.normalizeDonor(sourceName, address)),
            )
          ];
        if (knownDonorName === undefined || knownDonorName === sourceName) {
          continue;
        }
        normalizedDonors[knownDonorName] ??= [];
        if (!normalizedDonors[knownDonorName].includes(sourceName)) {
          normalizedDonors[knownDonorName].push(sourceName);
        }
      }
    } finally {
      this.activeNormalizeDonor = undefined;
    }

    // generate ids by combining the year and index of each donations sorted by oldest -> newest
    Object.values(yearDonations).forEach((donations) => {
      // iterate donations from the end
      for (let i = donations.length - 1; i >= 0; i--) {
        const donation = donations[i];
        if (donation[DonationField.Id] === "-1") {
          donation[DonationField.Id] = `${donationYear(donation)}-${i}`;
        }
      }
    });

    if (this.anonymizedDonors.length) {
      // anonymize specified donors
      const anonymizedSet = new Set(this.anonymizedDonors);
      donations.forEach((donation) => {
        if (anonymizedSet.has(donation[DonationField.DonorName])) {
          donation[DonationField.DonorName] = ANONYMIZED_DONOR_KEYWORD;
          donation[DonationField.DonorType] = DonorType.AnonymizedDonor;
          delete donation[DonationField.Address][AddressField.State];
        }
      });
    }

    const sortedYears = Array.from(yearsSet).toSorted();
    const donationData = {
      years: fillYears(sortedYears.at(0)!, sortedYears.at(-1)!),
      parties: Array.from(parties)
        // sort by party sum descending
        .toSorted((a, b) => partySums[b] - partySums[a])
        .map<Party>((party) => {
          const config = this.partyConfig(party);

          if (config.color === RANDOM_COLOR_MARKER) {
            config.color = generatePartyColor(config.code);
          }

          const years = [...(partyYears[party] ?? [])].toSorted();
          assertNonEmptyArray(years);

          return {
            [PartyField.Id]: config.code as ReceiverId,
            [PartyField.Short]: config.short,
            [PartyField.Color]: config.color,
            [PartyField.Wiki]: config.wiki,
            [PartyField.Sum]: partySums[party],
            [PartyField.Years]: [firstItem(years), lastItem(years)],
            // Add long name if it's different from short name
            ...(config.name !== config.short
              ? { [PartyField.Name]: config.name }
              : undefined),
            ...(config.abbr ? { [PartyField.Abbr]: config.abbr } : undefined),
          };
        }),
    };

    assertNoDuplicateIds(donations);

    // stable `txn_` ids: must run after anonymization, which changes donor names
    const idCountry = { code: countrySourceConfig.code };
    assignDuplicateIndexes(idCountry, donations);
    assertUniqueEntityIds(idCountry, donations);

    const lastDonationDate = donations.reduce<string | undefined>((acc, d) => {
      const date = d[DonationField.Date];
      if (!date) return acc;
      if (!acc) return date;
      return date > acc ? date : acc;
    }, undefined);

    const { donorFilters, receiverFilters, ...countryConfig } =
      countrySourceConfig;

    return {
      donations,
      parties: donationData.parties,
      countryConfig: {
        ...countryConfig,
        years: donationData.years,
        lastDonationDate,
        ...(hasDonationType
          ? { usedDonationTypes: [...foundDonationTypes].toSorted() }
          : undefined),
        ...(hasDonorType
          ? { usedDonorTypes: [...foundDonorTypes].toSorted() }
          : undefined),
      },
      transparencyData: {
        donorFilters,
        receiverFilters,
        filteredDonors: [...filteredOutDonors].toSorted(([a], [b]) =>
          b.localeCompare(a),
        ),
        filteredReceivers: [...filteredOutReceivers].toSorted(([a], [b]) =>
          b.localeCompare(a),
        ),
        normalizedDonors: Object.entries(normalizedDonors)
          .toSorted(([a], [b]) => a.localeCompare(b))
          .map(([name, variants]) => [name, variants.toSorted()]),
        normalizedReceivers: Object.entries(normalizedReceivers)
          .filter(([, variants]) => variants.size > 1)
          .map<[string, string[]]>(([receiver, variants]) => [
            receiver,
            [...variants].toSorted(),
          ])
          .toSorted(([a], [b]) => a.localeCompare(b)),
        anonymisation: {
          anonymisedByRequestCount: this.anonymizedDonorRecords.length,
          redactedUpstreamCount: this.redactedDonorCount,
        },
      },
      donorMeta: this.donorMeta,
    };
  }

  /**
   * Write processed donation data to the filesystem.
   */
  private async writeProcessedData(
    processedData: ProcessedDonationData,
  ): Promise<void> {
    await fs.mkdir(this.dataDir, { recursive: true });
    await fs.mkdir(this.taskDataDir, { recursive: true });

    const changed = await Promise.all([
      writeIfChanged(
        this.transparencyDataPath,
        jsonAsTsModule(JSON.stringify(processedData.transparencyData)),
      ),
      writeIfChanged(
        this.donationsDataPath,
        jsonAsTsModuleWithType(JSON.stringify(processedData.donations), {
          name: "Donation[]",
          as: "Donation[]",
          import:
            'import type { Donation } from "@donationwatch/core/types/donation";',
        }),
      ),
      writeIfChanged(
        this.donorMetaPath,
        jsonAsTsModuleWithType(JSON.stringify(processedData.donorMeta), {
          name: "DonorMetaSource",
          as: "DonorMetaSource",
          import:
            'import type { DonorMetaSource } from "@donationwatch/core/types/donor";',
        }),
      ),
      writeIfChanged(
        this.countryConfigPath,
        jsonAsTsModuleWithType(JSON.stringify(processedData.countryConfig), {
          name: `CountryConfig`,
          as: `CountryConfig`,
          import:
            'import type { CountryConfig } from "@donationwatch/core/types/country-config";',
        }),
      ),
      writeIfChanged(
        this.partiesDataPath,
        jsonAsTsModuleWithType(JSON.stringify(processedData.parties), {
          name: `Party[]`,
          as: `Party[]`,
          import:
            'import type { Party } from "@donationwatch/core/types/party";',
        }),
      ),
    ]);

    if (!changed.some(Boolean)) {
      this.log("No change in donation data, skipping build meta write");
      return;
    }

    await fs.writeFile(
      this.buildMetaPath,
      jsonAsTsModule(
        JSON.stringify({
          t: Date.now(),
        }),
      ),
    );
  }

  protected async loadAnonymizedDonors(): Promise<void> {
    try {
      // check if file exists and is readable
      await fs.access(this.anonymizedDonorsPath, constants.R_OK);

      const anonymizedDonorsContent = await fs.readFile(
        this.anonymizedDonorsPath,
        "utf-8",
      );
      const parsed: AnonymizedDonorEntry[] = JSON.parse(
        anonymizedDonorsContent,
      );
      this.anonymizedDonorRecords = parsed.map((entry) =>
        typeof entry === "string" ? { name: entry } : entry,
      );
      this.anonymizedDonors = this.anonymizedDonorRecords.map((r) => r.name);
    } catch (error) {
      const code = (error as NodeJS.ErrnoException)?.code;
      if (code === "ENOENT") {
        this.log(
          "No anonymized-donors.json found; proceeding without anonymization",
        );
      } else {
        this.log("Proceeding without anonymization", error);
      }
      this.anonymizedDonors = [];
      this.anonymizedDonorRecords = [];
    }
  }

  /**
   * Totals of the previously written donations, for the rebuild summary deltas.
   * Parses the generated module's embedded JSON directly instead of importing
   * it (no TS transform, no module cache entry) and keeps only the totals, so
   * the old donations can be garbage collected before extraction starts.
   */
  private async loadPreviousTotals(
    focusYears: string[],
  ): Promise<DonationTotals | null> {
    try {
      const donations = parseJsonTsModule<unknown>(
        await fs.readFile(this.donationsDataPath, "utf8"),
      );
      if (!Array.isArray(donations)) return null;
      return donationTotals(donations as Donation[], new Set(focusYears));
    } catch {
      return null;
    }
  }

  private printRebuildSummary(
    processedData: ProcessedDonationData,
    previousTotals: DonationTotals | null,
    focusYears: string[],
  ): void {
    const cfg = COUNTRY_CONFIG[this.country];
    const hasInterests = hasFeature(cfg, Features.DonorInterests);
    const fmt = (amount: number) =>
      new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: cfg.currency,
        maximumFractionDigits: 0,
      }).format(Math.round(amount));
    const fmtSigned = (amount: number) =>
      `${amount >= 0 ? "+" : "-"}${fmt(Math.abs(amount))}`;
    const fmtCountDelta = (delta: number) => `${delta >= 0 ? "+" : ""}${delta}`;

    const focusSet = new Set(focusYears);
    const current = donationTotals(processedData.donations, focusSet);
    const totalSum = current.sum;
    const focusSum = current.focusSum;
    const focusDonations = processedData.donations.filter((d) =>
      focusSet.has(donationYear(d)),
    );

    const byDonor = new Map<
      string,
      { sum: number; count: number; parties: Set<string> }
    >();
    let mappedInterestSum = 0;
    let mappedWikiSum = 0;

    for (const d of focusDonations) {
      const donor = d[DonationField.DonorName];
      const amount = d[DonationField.Amount];
      const party = d[DonationField.Receiver];
      const entry = byDonor.get(donor) ?? {
        sum: 0,
        count: 0,
        parties: new Set<string>(),
      };
      entry.sum += amount;
      entry.count++;
      entry.parties.add(party);
      byDonor.set(donor, entry);

      const meta = processedData.donorMeta.donors[donor];
      if (hasInterests && meta?.interests && meta.interests.length > 0) {
        mappedInterestSum += amount;
      }
      if (meta?.wiki) {
        mappedWikiSum += amount;
      }
    }

    const deltaAll = previousTotals
      ? ` (${fmtCountDelta(current.count - previousTotals.count)} rows, ${fmtSigned(totalSum - previousTotals.sum)})`
      : "";
    const deltaFocus = previousTotals
      ? ` (${fmtCountDelta(current.focusCount - previousTotals.focusCount)} rows, ${fmtSigned(focusSum - previousTotals.focusSum)})`
      : "";

    const focusLabel = [...focusSet].sort().join(", ");
    const lines: string[] = [
      `\n=== Rebuild Summary: ${cfg.code} (${cfg.id}) ===`,
      `All years: ${processedData.donations.length.toLocaleString()} donations, ${fmt(totalSum)}${deltaAll}`,
      `Year(s) ${focusLabel}: ${focusDonations.length.toLocaleString()} donations, ${fmt(focusSum)}${deltaFocus}`,
    ];
    if (focusSum > 0) {
      const wikiPct = ((mappedWikiSum / focusSum) * 100).toFixed(1);
      const interestPart = hasInterests
        ? ` | interests: ${((mappedInterestSum / focusSum) * 100).toFixed(1)}%`
        : "";
      lines.push(
        `Coverage (${focusLabel}): wiki ${wikiPct}%${interestPart} | unique donors: ${byDonor.size}`,
      );
    }
    if (this.skippedBelowThresholdCount > 0) {
      lines.push(
        `Skipped below-threshold parties: ${this.skippedBelowThresholdCount}`,
      );
    }

    const topDonors = [...byDonor.entries()]
      .sort((a, b) => b[1].sum - a[1].sum)
      .slice(0, 10);
    if (topDonors.length > 0) {
      lines.push(`Top ${topDonors.length} donors (${focusLabel}):`);
      for (const [donor, info] of topDonors) {
        const meta = processedData.donorMeta.donors[donor];
        const wikiFlag = meta?.wiki ? "wiki:✓" : "wiki:✗";
        const interestFlag = hasInterests
          ? meta?.interests?.length
            ? " int:✓"
            : " int:✗"
          : "";
        lines.push(
          `  ${fmt(info.sum).padStart(12)} | ${wikiFlag}${interestFlag} | ${[...info.parties].slice(0, 3).join(",")} | ${donor}`,
        );
      }
    }
    this.summaryLines = lines;
  }

  public async run(years: string[], focusYears?: string[]) {
    await this.loadAnonymizedDonors();

    years = years.filter((year) => year >= this.minimumProcessedYear);

    this.log("Running data loader for years", years);
    const summaryYears =
      focusYears && focusYears.length > 0
        ? focusYears
        : years.length > 0
          ? [years[years.length - 1]!]
          : [];
    const previousTotals = await this.loadPreviousTotals(summaryYears);
    this.stage = "extracting";
    const extractedData = await this.extractAllYearData(years);
    this.stage = "verifying";
    await this.afterExtract(extractedData);
    this.stage = `processing ${extractedData.length.toLocaleString("en-US")} rows`;
    const processedData = this.processYearData(extractedData);

    this.stage = "writing";
    await this.writeProcessedData(processedData);
    this.stage = "done";

    this.printRebuildSummary(processedData, previousTotals, summaryYears);
  }

  /** Minimum donation count or sum a party needs to be kept (tests turn it off). */
  protected partyRequirements(): { count: number; sum: number } {
    return (
      COUNTRY_CONFIG[this.country].knownPartyRequirements ?? {
        sum: 0,
        count: 0,
      }
    );
  }

  private expectNoUnknownParties(
    extractedDonations: ExtractedYearData[],
    donorFiltersRegex: RegExp[],
  ): ExtractedYearData[] {
    const knownPartyRequirements = this.partyRequirements();

    const partySumCounts: Record<string, { count: number; sum: number }> = {};

    extractedDonations.forEach((extracted) => {
      const party = extracted[DonationField.Receiver];

      // Skip counting this donation if it's from an ignored donor
      if (
        !applyDonorReceiverFilters(
          extracted[DonationField.DonorName],
          donorFiltersRegex,
        )
      )
        return;

      partySumCounts[party] ??= { count: 0, sum: 0 };
      partySumCounts[party].count++;
      partySumCounts[party].sum += extracted[DonationField.Amount];
    });

    const isAbovePartyRrequirements = (value: {
      count: number;
      sum: number;
    }) => {
      if (knownPartyRequirements.sum === -1) {
        return value.count >= knownPartyRequirements.count;
      }
      if (knownPartyRequirements.count === -1) {
        return value.sum >= knownPartyRequirements.sum;
      }

      return (
        value.sum >= knownPartyRequirements.sum ||
        value.count >= knownPartyRequirements.count
      );
    };

    const missingKeys = Object.entries(partySumCounts)
      .filter(([, value]) => isAbovePartyRrequirements(value))
      .filter(([party]) => !this.parties[party])
      .map(([party]) => party);

    const keptParties = new Set(
      Object.entries(partySumCounts)
        .filter(([, value]) => isAbovePartyRrequirements(value))
        .map(([party]) => party),
    );
    const droppedParties = Object.entries(partySumCounts)
      .filter(([, value]) => !isAbovePartyRrequirements(value))
      .map(([key, value]) => `${key} (sum ${value.sum}, count ${value.count})`);

    if (missingKeys.length) {
      throw new Error(
        `${missingKeys.length} unknown parties:\n${JSON.stringify(
          Object.fromEntries(
            missingKeys.map((p, i) => [
              p,
              {
                name: p,
                short: p,
                code: `${this.country.toUpperCase()}${i}`,
                color: `#ff0${`${i}`.padStart(3, "0")}`,
              },
            ]),
          ),
        )}`,
      );
    }

    this.skippedBelowThresholdCount = droppedParties.length;
    if (droppedParties.length) {
      this.log(
        `Skipping parties due to below threshold (sum ${knownPartyRequirements.sum}, count ${knownPartyRequirements.count}):\n`,
        droppedParties.join("\n"),
      );
    }

    return extractedDonations.filter((extracted) =>
      keptParties.has(extracted[DonationField.Receiver]),
    );
  }
}
