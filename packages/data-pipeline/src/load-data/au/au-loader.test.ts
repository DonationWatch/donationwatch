import {
  AddressField,
  DonationField,
} from "@donationwatch/core/types/donation";
import { DonorType } from "@donationwatch/core/types/donor";
import { PassThrough, Readable } from "stream";
import { describe, expect, test, vi } from "vitest";

let mockCsvContent = "";

vi.mock("fs", () => ({
  default: {
    createReadStream: () => Readable.from([mockCsvContent]),
  },
}));

vi.mock("unzipper", () => ({
  default: {
    ParseOne: () => new PassThrough(),
  },
}));

import type { DonorReturn } from "./donor-returns";

import { AuLoader, classifyDonorType } from "./au-loader";

class TestableAuLoader extends AuLoader {
  public donorReturns: DonorReturn[] = [];

  protected override cachedDonorReturns() {
    return Promise.resolve(this.donorReturns);
  }

  public testNormalizeReceiver(receiver: string) {
    return this.normalizeReceiver(receiver);
  }

  public testNormalizeDonor(donor: string) {
    return this.normalizeDonor(donor, { [AddressField.Country]: "AU" });
  }
}

describe("AU loader extractYearData", () => {
  test("parses CSV rows, fixes 2106 date typo, falls back to fiscal year, enforces minimumProcessedYear, and guards extractedOnce", async () => {
    mockCsvContent = [
      "Financial Year,Donor Name,Recipient Name,Donation Date,Value",
      "2023-24,Acme Holdings Pty Ltd,Australian Labor Party (ALP-NSW),15/03/2024,50000",
      "2016-17,Smith John,Liberal Party,05/07/2106,10000",
      "2022-23,Australian Workers Union (AWU),ALP NSW,,25000",
      "1998-99,Too Old Donor,ALP NSW,01/01/1998,5000",
    ].join("\n");

    const loader = new TestableAuLoader();
    const result = await loader.extractYearData();

    expect(result).toHaveLength(3);
    expect(result[0]).toMatchObject({
      [DonationField.Amount]: 50000,
      [DonationField.DonorName]: "Acme Holdings Pty Ltd",
      [DonationField.Date]: "2024-03-15",
      [DonationField.Address]: { [AddressField.Country]: "AU" },
      [DonationField.DonorType]: DonorType.Company,
    });
    // 2106 typo corrected to 2016
    expect(result[1]).toMatchObject({
      [DonationField.Date]: "2016-07-05",
      [DonationField.Amount]: 10000,
    });
    // Missing date falls back to start of financial year range
    expect(result[2]).toMatchObject({
      [DonationField.Date]: "2022",
      [DonationField.Amount]: 25000,
      [DonationField.DonorType]: DonorType.TradeUnion,
    });

    // Guard prevents duplicate extraction on subsequent years
    expect(await loader.extractYearData()).toEqual([]);
  });

  test("names the donor return only where the year and donor identify one", async () => {
    mockCsvContent = [
      "Financial Year,Donor Name,Recipient Name,Donation Date,Value",
      "2024-25,ORYXIUM PTY LIMITED,Liberal Party of Australia,18/10/2024,900000",
      "2021-22,ORYXIUM PTY LIMITED,Liberal Party of Australia,18/10/2021,550000",
      '2024-25,"Farquhar, Scott",Climate 200,18/10/2024,1000',
    ].join("\n");

    const loader = new TestableAuLoader();
    const donor = { financialYear: "2024-25", donorName: "Farquhar, Scott" };
    loader.donorReturns = [
      {
        returnId: 83196,
        financialYear: "2024-25",
        donorName: "ORYXIUM PTY LIMITED",
      },
      { returnId: 1, ...donor },
      { returnId: 2, ...donor },
    ];
    const result = await loader.extractYearData();

    expect(result.map((row) => row[DonationField.SourceDocument])).toEqual([
      "83196",
      undefined,
      undefined,
    ]);
  });
});

describe("AU loader normalizeReceiver", () => {
  test("maps short-code prefixes, suffixes, and parenthesized party tags without false positives", () => {
    const loader = new TestableAuLoader();

    expect(loader.testNormalizeReceiver("ALP-NSW")).toBe(
      "Australian Labor Party",
    );
    expect(
      loader.testNormalizeReceiver("Australian Labor Party (ALP-NSW)"),
    ).toBe("Australian Labor Party");
    expect(loader.testNormalizeReceiver("NSW LIB")).toBe(
      "Liberal Party of Australia",
    );
    expect(loader.testNormalizeReceiver("GRN / Victoria")).toBe(
      "Australian Greens",
    );
    // "ALPHA" must not trigger "ALP" short-match
    expect(loader.testNormalizeReceiver("ALPHA PARTY")).toBe("ALPHA PARTY");
  });

  test("maps the former HEMP Party name to Legalise Cannabis Australia", () => {
    const loader = new TestableAuLoader();

    expect(
      loader.testNormalizeReceiver(
        "Help End Marijuana Prohibition (HEMP) Party",
      ),
    ).toBe("Legalise Cannabis Australia");
  });

  test.each([
    ["Hon Daniel Tehan MP", "Dan Tehan"],
    ["Antony Pasin MP", "Tony Pasin"],
    ["Senator Dean Smith", "Dean Smith"],
    ["Mr Jerome Laxale MP", "Jerome Laxale"],
  ])("maps %s to the defined receiver %s", (published, receiver) => {
    const loader = new TestableAuLoader();

    expect(loader.testNormalizeReceiver(published)).toBe(receiver);
    expect(loader.parties[receiver]).toBeDefined();
  });
});

describe("AU loader normalizeDonor", () => {
  test.each([
    ["Ramsay Health Care Limited", "Ramsay Health Care Ltd"],
    ["Members Health Fund Alliance", "Members Health Fund Alliance"],
    ["nib health funds limited", "nib health funds Ltd"],
    [
      "Blackwater Community Service Club Inc",
      "Blackwater Community Service Club Inc",
    ],
  ])("keeps %s apart from the health unions", (published, donor) => {
    expect(new TestableAuLoader().testNormalizeDonor(published)).toBe(donor);
  });

  test.each([
    ["Health Services Union NSW", "Health Services Union (HSU)"],
    [
      "Health & Community Services Union Vic No. 2 HSU",
      "Health and Community Services Union (HSU)",
    ],
    ["HACSU Vic No.2 Branch", "Health and Community Services Union (HSU)"],
    ["United Workers Union", "United Workers Union (UWU)"],
  ])("maps the union name %s to %s", (published, donor) => {
    expect(new TestableAuLoader().testNormalizeDonor(published)).toBe(donor);
  });
});

describe("AU loader classifyDonorType", () => {
  test("classifies corporate suffixes as Company while excluding comma-formatted individuals", () => {
    expect(classifyDonorType("Acme Holdings Pty Ltd")).toBe(DonorType.Company);
    expect(classifyDonorType("Example Mining Ltd.")).toBe(DonorType.Company);
    expect(classifyDonorType("Global Energy Corporation")).toBe(
      DonorType.Company,
    );
    expect(classifyDonorType("Smith, John")).toBeUndefined();
  });

  test("excludes non-company interest entities (associations/foundations/councils) from Company classification", () => {
    expect(classifyDonorType("Minerals Council of Australia")).not.toBe(
      DonorType.Company,
    );
    expect(classifyDonorType("Australian Hotels Association")).not.toBe(
      DonorType.Company,
    );
  });
});
