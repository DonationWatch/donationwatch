import { describe, expect, test } from "vitest";

import type { Donation, ReceiverId } from "../types/donation";

import { AddressField, DonationField } from "../types/donation";
import {
  ANONYMIZED_DONOR_KEYWORD,
  DONOR_TO_PARTY_BY_YEAR,
  REDACTED_DONOR_KEYWORD,
} from "./config";
import {
  getDonationDonorName,
  getDonorName,
  isDonorToPartyByYear,
  isPooledDonor,
  isRedactedDonor,
  smallDonorsPool,
  sortedReceiverSums,
  summarizeDonorDonations,
} from "./donor";

const mockT = (
  key:
    | "anonymizedDonor"
    | "redactedDonor"
    | "donorToPartyByYear"
    | "smallDonorsToPartyByYear",
  values?: { year?: string },
) => (values?.year ? `${key}:${values.year}` : key);

describe("donor sentinel predicates", () => {
  test("isRedactedDonor checks leading redacted keyword character", () => {
    expect(isRedactedDonor(`${REDACTED_DONOR_KEYWORD}123`)).toBe(true);
    expect(isRedactedDonor("Jane Doe")).toBe(false);
    expect(isRedactedDonor("")).toBe(false);
  });

  test("isDonorToPartyByYear checks leading party-by-year keyword character", () => {
    expect(isDonorToPartyByYear(`${DONOR_TO_PARTY_BY_YEAR}_2024`)).toBe(true);
    expect(isDonorToPartyByYear("Jane Doe")).toBe(false);
    expect(isDonorToPartyByYear("")).toBe(false);
  });
});

describe("isPooledDonor", () => {
  test.each([
    [ANONYMIZED_DONOR_KEYWORD, true],
    [smallDonorsPool("2024", "DPP"), true],
    [`${DONOR_TO_PARTY_BY_YEAR}_2024_60`, false],
    [`${REDACTED_DONOR_KEYWORD}TW1`, false],
    ["Acme_small", false],
  ])("%j is %s", (donor, expected) => {
    expect(isPooledDonor(donor)).toBe(expected);
  });
});

describe("getDonorName & getDonationDonorName", () => {
  test("translates anonymized donor sentinel", () => {
    expect(getDonorName(ANONYMIZED_DONOR_KEYWORD, mockT)).toBe(
      "anonymizedDonor",
    );
  });

  test("translates redacted donor sentinel", () => {
    expect(getDonorName(`${REDACTED_DONOR_KEYWORD}42`, mockT)).toBe(
      "redactedDonor",
    );
  });

  test("translates donor-to-party-by-year sentinel with extracted year", () => {
    expect(getDonorName(`${DONOR_TO_PARTY_BY_YEAR}_2023`, mockT)).toBe(
      "donorToPartyByYear:2023",
    );
  });

  test("translates small donors pool with extracted year", () => {
    expect(getDonorName(smallDonorsPool("2023", "DPP"), mockT)).toBe(
      "smallDonorsToPartyByYear:2023",
    );
  });

  test("returns regular donor names unchanged", () => {
    expect(getDonorName("Acme Corp", mockT)).toBe("Acme Corp");
  });

  test("getDonationDonorName delegates using DonationField.DonorName", () => {
    const donation: Donation = {
      [DonationField.Id]: "1",
      [DonationField.Amount]: 1000,
      [DonationField.Date]: "2024-01-01",
      [DonationField.DonorName]: `${DONOR_TO_PARTY_BY_YEAR}_2024`,
      [DonationField.Receiver]: "CDU" as ReceiverId,
      [DonationField.Address]: { [AddressField.Country]: "DE" },
    };

    expect(getDonationDonorName(donation, mockT)).toBe(
      "donorToPartyByYear:2024",
    );
  });
});

describe("summarizeDonorDonations", () => {
  const donation = (date: string, amount: number, receiver: string) =>
    ({
      [DonationField.Date]: date,
      [DonationField.Amount]: amount,
      [DonationField.Receiver]: receiver as ReceiverId,
    }) as Donation;

  test("totals donations overall, per receiver and per year", () => {
    expect(
      summarizeDonorDonations([
        donation("2020-01-01", 100, "A"),
        donation("2020-06-01", 50, "B"),
        donation("2021", 25, "A"),
      ]),
    ).toEqual({
      count: 3,
      sum: 175,
      byReceiver: { A: { count: 2, sum: 125 }, B: { count: 1, sum: 50 } },
      byYear: { "2020": { count: 2, sum: 150 }, "2021": { count: 1, sum: 25 } },
    });
  });

  test("returns zeros for no donations", () => {
    expect(summarizeDonorDonations([])).toEqual({
      count: 0,
      sum: 0,
      byReceiver: {},
      byYear: {},
    });
  });

  test("sortedReceiverSums returns receiver sums highest first", () => {
    const { byReceiver } = summarizeDonorDonations([
      donation("2020-01-01", 50, "B"),
      donation("2020-06-01", 100, "A"),
      donation("2021", 25, "A"),
    ]);
    expect(sortedReceiverSums(byReceiver)).toEqual([
      ["A", 125],
      ["B", 50],
    ]);
  });
});
