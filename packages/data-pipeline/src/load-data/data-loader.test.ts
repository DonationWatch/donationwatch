import type { TrackedCountryCode } from "@donationwatch/core/types/country";
import type { ReceiverId } from "@donationwatch/core/types/donation";
import type { DonorMetaSource } from "@donationwatch/core/types/donor";

import { TrackedCountry } from "@donationwatch/core/types/country";
import {
  AddressField,
  DonationField,
} from "@donationwatch/core/types/donation";
import { DonorType } from "@donationwatch/core/types/donor";
import { PartyField } from "@donationwatch/core/types/party";
import {
  ANONYMIZED_DONOR_KEYWORD,
  REDACTED_DONOR_KEYWORD,
} from "@donationwatch/core/utils/config";
import {
  donationIdFor,
  generateDonorId,
  legacyDonorIdLookup,
} from "@donationwatch/core/utils/entity-id";
import fs from "fs/promises";
import { createHash } from "node:crypto";
import os from "os";
import path from "path";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import type { ExtractedYearData, PartyConfig } from "./data-loader";

import { DataLoader } from "./data-loader";
import { assertUniqueEntityIds, buildLegacyDonorIdTable } from "./entity-ids";

const TEST_PARTIES: Record<string, PartyConfig> = {
  "Party Alpha": {
    color: "#ff0000",
    code: "ALPHA",
    short: "PA",
    name: "Party Alpha",
  },
  "Party Beta": {
    color: "#0000ff",
    code: "BETA",
    short: "PB",
    name: "Party Beta",
  },
};

class TestDataLoader extends DataLoader {
  parties = TEST_PARTIES;
  donorMeta: DonorMetaSource = { donors: {} };

  cacheFile(_year: string): string {
    return `/tmp/test-cache-${_year}.json`;
  }

  async loadYearDataToCache(): Promise<void> {
    // no-op for testing
  }

  async extractYearData(): Promise<ExtractedYearData[]> {
    return [];
  }

  constructor() {
    super("DE" as TrackedCountryCode, TrackedCountry.germany);
  }

  // The tests use one or two donations per party
  protected override partyRequirements() {
    return { count: 0, sum: 0 };
  }

  /**
   * Expose setting of anonymized donors for testing.
   */
  setAnonymizedDonors(donors: string[]) {
    this.anonymizedDonors = donors;
  }

  getAnonymizedDonors(): string[] {
    return this.anonymizedDonors;
  }

  getAnonymizedDonorsPath(): string {
    return this.anonymizedDonorsPath;
  }

  /**
   * Expose cachedExtract with the cache dir pointed at a test directory.
   */
  testCachedExtract(
    cacheDir: string,
    sourceFile: string,
    codeFiles: string[],
    extract: () => Promise<ExtractedYearData[]>,
  ): Promise<ExtractedYearData[]> {
    (this as unknown as { cacheDir: string }).cacheDir = cacheDir;
    return this.cachedExtract("extract", sourceFile, codeFiles, extract);
  }

  async testLoadAnonymizedDonors(): Promise<void> {
    return this.loadAnonymizedDonors();
  }
}

function createDonation(
  overrides: Partial<ExtractedYearData> = {},
): ExtractedYearData {
  return {
    idx: "0",
    [DonationField.Amount]: 50_000,
    [DonationField.DonorName]: "Test Donor",
    [DonationField.Date]: "2024-06-15",
    [DonationField.Receiver]: "Party Alpha" as ReceiverId,
    [DonationField.Address]: {
      [AddressField.Country]: "DE",
      [AddressField.State]: "BY",
    },
    ...overrides,
  };
}

let loader: TestDataLoader;

beforeEach(() => {
  loader = new TestDataLoader();
});

describe("data loader", () => {
  test("anonymization of donors via optional anonymized-donors.json works", () => {
    const donations: ExtractedYearData[] = [
      createDonation({
        idx: "1",
        [DonationField.DonorName]: "Secret Donor",
        [DonationField.Amount]: 100_000,
        [DonationField.Address]: {
          [AddressField.Country]: "DE",
          [AddressField.State]: "NW",
        },
      }),
      createDonation({
        idx: "2",
        [DonationField.DonorName]: "Public Donor",
        [DonationField.Amount]: 50_000,
      }),
      createDonation({
        idx: "3",
        [DonationField.DonorName]: "Another Secret Donor",
        [DonationField.Amount]: 75_000,
        [DonationField.Receiver]: "Party Beta" as ReceiverId,
      }),
    ];

    loader.setAnonymizedDonors(["Secret Donor", "Another Secret Donor"]);

    const result = loader.processYearData(donations);

    const anonymized = result.donations.filter(
      (d) => d[DonationField.DonorName] === ANONYMIZED_DONOR_KEYWORD,
    );
    const nonAnonymized = result.donations.filter(
      (d) => d[DonationField.DonorName] !== ANONYMIZED_DONOR_KEYWORD,
    );

    expect(anonymized).toHaveLength(2);
    expect(nonAnonymized).toHaveLength(1);
    expect(nonAnonymized[0][DonationField.DonorName]).toBe("Public Donor");

    // anonymized donors should have their type set and state removed
    for (const donation of anonymized) {
      expect(donation[DonationField.DonorType]).toBe(DonorType.AnonymizedDonor);
      expect(
        donation[DonationField.Address][AddressField.State],
      ).toBeUndefined();
    }
  });

  test("non-anonymized donors retain their state", () => {
    const donations: ExtractedYearData[] = [
      createDonation({
        idx: "1",
        [DonationField.DonorName]: "Normal Donor",
        [DonationField.Amount]: 50_000,
        [DonationField.Address]: {
          [AddressField.Country]: "DE",
          [AddressField.State]: "BY",
        },
      }),
    ];

    loader.setAnonymizedDonors([]);

    const result = loader.processYearData(donations);

    expect(result.donations).toHaveLength(1);
    expect(result.donations[0][DonationField.DonorName]).toBe("Normal Donor");
    expect(result.donations[0][DonationField.Address][AddressField.State]).toBe(
      "BY",
    );
    expect(result.donations[0][DonationField.DonorType]).toBeUndefined();
  });

  test("anonymization replaces all occurrences of same donor name", () => {
    const donations: ExtractedYearData[] = [
      createDonation({
        idx: "1",
        [DonationField.DonorName]: "Repeat Donor",
        [DonationField.Amount]: 40_000,
      }),
      createDonation({
        idx: "2",
        [DonationField.DonorName]: "Repeat Donor",
        [DonationField.Amount]: 60_000,
        [DonationField.Date]: "2024-07-01",
      }),
    ];

    loader.setAnonymizedDonors(["Repeat Donor"]);

    const result = loader.processYearData(donations);

    expect(result.donations).toHaveLength(2);
    for (const donation of result.donations) {
      expect(donation[DonationField.DonorName]).toBe(ANONYMIZED_DONOR_KEYWORD);
      expect(donation[DonationField.DonorType]).toBe(DonorType.AnonymizedDonor);
    }
  });

  test("processYearData generates correct party data", () => {
    const donations: ExtractedYearData[] = [
      createDonation({
        idx: "1",
        [DonationField.DonorName]: "Donor A",
        [DonationField.Amount]: 100_000,
        [DonationField.Receiver]: "Party Alpha" as ReceiverId,
      }),
      createDonation({
        idx: "2",
        [DonationField.DonorName]: "Donor B",
        [DonationField.Amount]: 200_000,
        [DonationField.Receiver]: "Party Beta" as ReceiverId,
      }),
    ];

    const result = loader.processYearData(donations);

    expect(result.parties).toHaveLength(2);
    expect(result.parties[0][PartyField.Id]).toBe("BETA");
    expect(result.parties[0][PartyField.Sum]).toBe(200_000);
    expect(result.parties[1][PartyField.Id]).toBe("ALPHA");
    expect(result.parties[1][PartyField.Sum]).toBe(100_000);
  });

  test("processYearData assigns unique ids per donation", () => {
    const donations: ExtractedYearData[] = [
      createDonation({
        idx: "1",
        [DonationField.DonorName]: "Donor X",
        [DonationField.Amount]: 50_000,
      }),
      createDonation({
        idx: "2",
        [DonationField.DonorName]: "Donor Y",
        [DonationField.Amount]: 60_000,
      }),
      createDonation({
        idx: "3",
        [DonationField.DonorName]: "Donor Z",
        [DonationField.Amount]: 70_000,
      }),
    ];

    const result = loader.processYearData(donations);

    const ids = result.donations.map((d) => d[DonationField.Id]);
    const uniqueIds = new Set(ids);
    expect(uniqueIds.size).toBe(ids.length);
  });

  describe("stable entity ids", () => {
    test("numbers rows with the same donor, party, date and amount", () => {
      const result = loader.processYearData([
        createDonation({ idx: "1" }),
        createDonation({ idx: "2" }),
        createDonation({ idx: "3", [DonationField.Amount]: 40_000 }),
        createDonation({ idx: "4" }),
      ]);

      const byAmount = (amount: number) =>
        result.donations.filter((d) => d[DonationField.Amount] === amount);

      expect(
        byAmount(50_000).map((d) => d[DonationField.DuplicateIndex]),
      ).toEqual([undefined, 1, 2]);
      // a unique row never stores the field
      expect(byAmount(40_000)[0]).not.toHaveProperty(
        String(DonationField.DuplicateIndex),
      );

      const txnIds = result.donations.map((d) =>
        donationIdFor({ code: "DE" }, d),
      );
      expect(new Set(txnIds).size).toBe(4);
    });

    test("anonymized donors that become identical rows get distinct ids", () => {
      loader.setAnonymizedDonors(["Secret A", "Secret B"]);
      const result = loader.processYearData([
        createDonation({ idx: "1", [DonationField.DonorName]: "Secret A" }),
        createDonation({ idx: "2", [DonationField.DonorName]: "Secret B" }),
      ]);

      const txnIds = result.donations.map((d) =>
        donationIdFor({ code: "DE" }, d),
      );
      expect(new Set(txnIds).size).toBe(2);
    });

    test("fails when two different donor names map to the same donor id", () => {
      const result = loader.processYearData([createDonation({ idx: "1" })]);
      const [donation] = result.donations;
      expect(() =>
        assertUniqueEntityIds({ code: "DE" }, [
          donation,
          { ...donation, [DonationField.DonorName]: "test  DONOR" },
        ]),
      ).toThrow(/Donor id collision/);
    });

    test("fails when two donations share an id", () => {
      const result = loader.processYearData([createDonation({ idx: "1" })]);
      const [donation] = result.donations;
      expect(() =>
        assertUniqueEntityIds({ code: "DE" }, [donation, { ...donation }]),
      ).toThrow(/Donation id collision/);
    });
  });

  test("cancels matched +X / -X blank-donor refund pairs per receiver and redacts remaining positive blank donors", () => {
    const donations: ExtractedYearData[] = [
      // Matched +50,000 / -50,000 blank-donor pair for Party Alpha -> should cancel out
      createDonation({
        idx: "1",
        [DonationField.DonorName]: "",
        [DonationField.Amount]: 50_000,
        [DonationField.Date]: "2024-06-10",
        [DonationField.Receiver]: "Party Alpha" as ReceiverId,
      }),
      createDonation({
        idx: "2",
        [DonationField.DonorName]: "",
        [DonationField.Amount]: -50_000,
        [DonationField.Date]: "2024-06-15",
        [DonationField.Receiver]: "Party Alpha" as ReceiverId,
      }),
      // Unreturned +60,000 blank-donor entry for Party Alpha -> should be redacted and kept
      createDonation({
        idx: "3",
        [DonationField.DonorName]: "",
        [DonationField.Amount]: 60_000,
        [DonationField.Date]: "2024-06-20",
        [DonationField.Receiver]: "Party Alpha" as ReceiverId,
      }),
    ];

    const result = loader.processYearData(donations);

    expect(result.donations).toHaveLength(1);
    expect(result.donations[0][DonationField.Amount]).toBe(60_000);
    expect(
      result.donations[0][DonationField.DonorName].startsWith(
        REDACTED_DONOR_KEYWORD,
      ),
    ).toBe(true);
    expect(result.parties[0][PartyField.Sum]).toBe(60_000);
    expect(result.transparencyData.anonymisation?.redactedUpstreamCount).toBe(
      1,
    );
  });

  describe("anonymized-donors.json file loading", () => {
    let tempFilePath: string;
    let fileCreated = false;

    afterEach(async () => {
      if (fileCreated) {
        await fs.unlink(tempFilePath).catch(() => {});
        fileCreated = false;
      }
    });

    test("loads anonymized donors from config file when it exists", async () => {
      tempFilePath = loader.getAnonymizedDonorsPath();
      const expectedDonors = ["Donor One", "Donor Two", "Donor Three"];

      await fs.writeFile(tempFilePath, JSON.stringify(expectedDonors), "utf-8");
      fileCreated = true;

      await loader.testLoadAnonymizedDonors();

      expect(loader.getAnonymizedDonors()).toEqual(expectedDonors);
    });

    test("defaults to empty list when config file does not exist", async () => {
      // Pre-set some donors to confirm they get cleared
      loader.setAnonymizedDonors(["Should Be Cleared"]);

      await loader.testLoadAnonymizedDonors();

      expect(loader.getAnonymizedDonors()).toEqual([]);
    });
  });
});

describe("cachedExtract", () => {
  let dir: string;
  let sourceFile: string;
  let codeFile: string;

  beforeEach(async () => {
    dir = await fs.mkdtemp(path.join(os.tmpdir(), "cached-extract-"));
    sourceFile = path.join(dir, "source.zip");
    codeFile = path.join(dir, "loader.ts");
    await fs.writeFile(sourceFile, "source v1");
    await fs.writeFile(codeFile, "code v1");
  });

  afterEach(async () => {
    await fs.rm(dir, { recursive: true, force: true });
  });

  const run = (extract: () => Promise<ExtractedYearData[]>) =>
    loader.testCachedExtract(dir, sourceFile, [codeFile], extract);

  test("extracts once and reuses the result while nothing changed", async () => {
    const extract = vi.fn(async () => [createDonation()]);

    expect(await run(extract)).toEqual([createDonation()]);
    expect(await run(extract)).toEqual([createDonation()]);
    expect(extract).toHaveBeenCalledTimes(1);
  });

  test("extracts again when the source file changes", async () => {
    const extract = vi.fn(async () => [createDonation()]);
    await run(extract);

    await fs.writeFile(sourceFile, "source v2 with a different size");
    await run(extract);

    expect(extract).toHaveBeenCalledTimes(2);
  });

  test("extracts again when a code file changes", async () => {
    const extract = vi.fn(async () => [createDonation()]);
    await run(extract);

    await fs.writeFile(codeFile, "code v2");
    await run(extract);

    expect(extract).toHaveBeenCalledTimes(2);
  });

  test("extracts again when the cached file is corrupt", async () => {
    const extract = vi.fn(async () => [createDonation()]);
    await run(extract);

    await fs.writeFile(path.join(dir, "extract.json"), "{ not json");
    expect(await run(extract)).toEqual([createDonation()]);

    expect(extract).toHaveBeenCalledTimes(2);
  });

  test("restores NaN amounts, which JSON stores as null", async () => {
    const extract = async () => [
      createDonation({ [DonationField.Amount]: NaN }),
    ];
    await run(extract);

    const [cached] = await run(extract);

    expect(cached?.[DonationField.Amount]).toBeNaN();
  });
});

describe("legacy donor id table", () => {
  test("every legacy sha1 donor id resolves to the donor's new id", () => {
    const names = ["Winfried Stöcker", "Acme GmbH", "Erika Musterfrau"];
    const table = buildLegacyDonorIdTable({ code: "DE" }, names);

    for (const name of names) {
      // independent source: Node's crypto, which produced today's donor URLs
      const sha1 = createHash("sha1").update(name).digest("hex");
      const { file, key } = legacyDonorIdLookup(sha1);
      expect(`dnr_de_${table[file][key]}`).toBe(generateDonorId("DE", name));
    }
  });

  test("pins the shortened key layout", () => {
    const table = buildLegacyDonorIdTable({ code: "DE" }, ["Winfried Stöcker"]);
    const sha1 = createHash("sha1").update("Winfried Stöcker").digest("hex");
    expect(table).toEqual({
      [sha1[0]]: { [sha1.substring(1, 11)]: "b653ekt4vp4ekqzq" },
    });
  });
});
