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
import { donationYear, fillYears } from "@donationwatch/core/utils/date";
import { Features, hasFeature } from "@donationwatch/core/utils/features";
import { donationDateSorter } from "@donationwatch/core/utils/sort";
import assert from "assert";
import fs, { constants } from "fs/promises";
import { format } from "node:util";
import path from "path";
import { fileURLToPath, pathToFileURL } from "url";

import { DATA_COUNTRIES_DIR } from "../paths";
import {
  jsonAsTsModule,
  jsonAsTsModuleWithType,
  writeIfChanged,
} from "../utils";
import {
  assertNoDuplicateIds,
  generatePartyColor,
  RANDOM_COLOR_MARKER,
} from "./util";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export interface PartyConfig {
  color: `#${string}`;
  code: string;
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
      __dirname,
      countryCode.toLowerCase(),
      ".donations-cache",
    );
    this.dataDir = path.join(DATA_COUNTRIES_DIR, country);
    this.taskDataDir = path.join(
      __dirname,
      "../data",
      countryCode.toLowerCase(),
    );

    this.donationsDataPath = path.join(this.taskDataDir, "donations.ts");
    this.donorMetaPath = path.join(this.taskDataDir, "donor-meta.ts");
    this.transparencyDataPath = path.join(this.taskDataDir, "transparency.ts");

    this.countryConfigPath = path.join(this.dataDir, "country-config.ts");
    this.partiesDataPath = path.join(this.dataDir, "parties.ts");
    this.buildMetaPath = path.join(this.dataDir, "build.ts");

    this.anonymizedDonorsPath = path.join(
      __dirname,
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

  protected normalizeDonor(
    donor: string,
    // oxlint-disable-next-line @typescript-eslint/no-unused-vars
    _address: ExtractedDonationAddress,
  ): string {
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

  protected normalizeReceiver(receiver: string): string {
    return receiver.normalize("NFKC").trim();
  }

  protected normalizeIsoDate(isoString: string) {
    const [year, month, day] = isoString.split("-");

    return [
      year.substring(0, 4),
      month.substring(0, 2).padStart(2, "0"),
      day.substring(0, 2).padStart(2, "0"),
    ].join("-") as `${number}-${number}-${number}`;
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

  private async extractAllYearData(
    years: string[],
  ): Promise<ExtractedYearData[]> {
    const data = await Promise.all(
      years.map((year) =>
        this.extractYearData(year).catch((error) => {
          this.error("Error extracting data for year", year, error);
          return [];
        }),
      ),
    );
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
        if (d[DonationField.Date].substring(0, 4) < this.minimumProcessedYear)
          return false;

        // Filter out lower than minPublicDonationAmount
        // Uses absolute value to also filter out negative donations below the threshold
        if (
          Math.abs(d[DonationField.Amount]) <
          countrySourceConfig.minPublicDonationAmount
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

    {
      // normalize receiver names
      extractedDonations.forEach((extracted) => {
        const preNormalized = this.preNormalizeReceiver(
          extracted[DonationField.Receiver],
        );
        const normalized = this.normalizeReceiver(preNormalized);

        normalizedReceivers[normalized] ??= new Set();
        if (preNormalized !== normalized) {
          normalizedReceivers[normalized].add(preNormalized);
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
    const yearsSet = new Set<string>([`${new Date().getFullYear()}`]);
    const donations: Donation[] = [];

    const donorMappings: Record<string, string> = {};
    const normalizedDonors: Record<string, string[]> = {};

    const foundDonorTypes = new Set<DonorType>();
    const foundDonationTypes = new Set<DonationType>();

    this.expectNoUnknownParties(extractedDonations, donorFiltersRegex).forEach(
      (extracted) => {
        const { idx, ...extractedDonation } = extracted;

        // normalize name
        extractedDonation[DonationField.DonorName] = this.preNormalizeDonor(
          extractedDonation[DonationField.DonorName],
        );
        const normalizedDonorName = this.preNormalizeDonor(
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

        const donorKey = this.generateDonorKey(donorName);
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

        const donation: Donation = {
          // we use -1 as a placeholder for the id, we will generate them later
          [DonationField.Id]: "-1",
          ...extractedDonation,
          [DonationField.DonorName]: knownDonorName,
          [DonationField.Receiver]: this.partyConfig(
            extractedDonation[DonationField.Receiver],
          ).code as ReceiverId,
          [DonationField.Address]: {
            [AddressField.Country]:
              extractedDonation[DonationField.Address][AddressField.Country],
            [AddressField.State]:
              extractedDonation[DonationField.Address][AddressField.State],
          },
        };

        // if state is missing, only keep country in the address
        if (!donation[DonationField.Address][AddressField.State]) {
          delete donation[DonationField.Address][AddressField.State];
        }

        // normalize date if needed
        if (donation[DonationField.Date].length > 4) {
          donation[DonationField.Date] = this.normalizeIsoDate(
            donation[DonationField.Date],
          );
        }

        // check if date is actually a valid date
        const date = new Date(donation[DonationField.Date]);
        assert(
          !isNaN(date.getTime()),
          `Date is valid: ${donation[DonationField.Date]} (${date.getTime()})`,
        );

        yearDonations[extractedYear] ??= [];
        yearDonations[extractedYear].push(donation);
        donations.push(donation);
      },
    );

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

  private async loadPreviousDonations(): Promise<Donation[] | null> {
    try {
      await fs.access(this.donationsDataPath, constants.R_OK);
      const mod = (await import(
        `${pathToFileURL(this.donationsDataPath).href}?t=${Date.now()}`
      )) as { default: Donation[] };
      return Array.isArray(mod.default) ? mod.default : null;
    } catch {
      return null;
    }
  }

  private printRebuildSummary(
    processedData: ProcessedDonationData,
    previousDonations: Donation[] | null,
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

    const totalSum = processedData.donations.reduce(
      (acc, d) => acc + d[DonationField.Amount],
      0,
    );
    const prevSum = previousDonations
      ? previousDonations.reduce((acc, d) => acc + d[DonationField.Amount], 0)
      : null;

    const focusSet = new Set(focusYears);
    const focusDonations = processedData.donations.filter((d) =>
      focusSet.has(donationYear(d)),
    );
    const prevFocusDonations = previousDonations
      ? previousDonations.filter((d) => focusSet.has(donationYear(d)))
      : null;

    const focusSum = focusDonations.reduce(
      (acc, d) => acc + d[DonationField.Amount],
      0,
    );
    const prevFocusSum = prevFocusDonations
      ? prevFocusDonations.reduce((acc, d) => acc + d[DonationField.Amount], 0)
      : null;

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

    const deltaAll =
      previousDonations && prevSum !== null
        ? ` (${fmtCountDelta(processedData.donations.length - previousDonations.length)} rows, ${fmtSigned(totalSum - prevSum)})`
        : "";
    const deltaFocus =
      prevFocusDonations && prevFocusSum !== null
        ? ` (${fmtCountDelta(focusDonations.length - prevFocusDonations.length)} rows, ${fmtSigned(focusSum - prevFocusSum)})`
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
    const previousDonations = await this.loadPreviousDonations();
    const extractedData = await this.extractAllYearData(years);
    const processedData = this.processYearData(extractedData);

    await this.writeProcessedData(processedData);

    const summaryYears =
      focusYears && focusYears.length > 0
        ? focusYears
        : years.length > 0
          ? [years[years.length - 1]!]
          : [];
    this.printRebuildSummary(processedData, previousDonations, summaryYears);
  }

  private expectNoUnknownParties(
    extractedDonations: ExtractedYearData[],
    donorFiltersRegex: RegExp[],
  ): ExtractedYearData[] {
    const knownPartyRequirements = COUNTRY_CONFIG[this.country]
      .knownPartyRequirements ?? {
      sum: 0,
      count: 0,
    };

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
