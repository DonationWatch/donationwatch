import type { Donation, ReceiverId } from "@donationwatch/core/types/donation";

import {
  AddressField,
  DonationField,
} from "@donationwatch/core/types/donation";
import { describe, expect, test } from "vitest";

import {
  computeYearDonationStats,
  getBiggestDonationsInYears,
} from "./get-year-donation-stats";

const donation = (
  id: string,
  donor: string,
  amount: number,
  date: string,
  receiver = "CDU",
): Donation => ({
  [DonationField.Id]: id,
  [DonationField.DonorName]: donor,
  [DonationField.Amount]: amount,
  [DonationField.Date]: date,
  [DonationField.Receiver]: receiver as ReceiverId,
  [DonationField.Address]: { [AddressField.Country]: "DE" },
});

const scope = {
  years: ["2024", "2025", "2026"],
  parties: new Set(["CDU", "SPD"] as ReceiverId[]),
};

describe("computeYearDonationStats", () => {
  test("keeps the three biggest donations per year, year-only dates included", () => {
    const stats = computeYearDonationStats(
      [
        donation("1", "A", 100, "2025-01-05"),
        donation("2", "B", 400, "2025"),
        donation("3", "C", 300, "2025-06-01", "SPD"),
        donation("4", "D", 50, "2025-08-01"),
        donation("5", "E", 900, "2026-02-01"),
      ],
      scope,
    );

    expect(stats["2025"].biggestDonations).toEqual([
      { date: "2025", donor: "B", amount: 400, receiver: "CDU" },
      { date: "2025-06-01", donor: "C", amount: 300, receiver: "SPD" },
      { date: "2025-01-05", donor: "A", amount: 100, receiver: "CDU" },
    ]);
    expect(stats["2026"].biggestDonations).toEqual([
      { date: "2026-02-01", donor: "E", amount: 900, receiver: "CDU" },
    ]);
  });

  test("ignores donations the party year sums ignore", () => {
    const stats = computeYearDonationStats(
      [
        donation("1", "Unknown party", 9000, "2025-01-01", "OTHER"),
        donation("2", "Untracked year", 9000, "2019-01-01"),
        donation("3", "Counted", 10, "2025-02-01"),
      ],
      scope,
    );

    expect(Object.keys(stats)).toEqual(["2025"]);
    expect(stats["2025"].biggestDonations.map((d) => d.donor)).toEqual([
      "Counted",
    ]);
  });
});

describe("getBiggestDonationsInYears", () => {
  test("merges the per-year lists for a range", () => {
    const stats = computeYearDonationStats(
      [
        donation("1", "A", 100, "2024-01-01"),
        donation("2", "B", 500, "2025-01-01"),
        donation("3", "C", 300, "2026-01-01"),
        donation("4", "D", 200, "2026-02-01"),
      ],
      scope,
    );

    expect(
      getBiggestDonationsInYears(stats, ["2025", "2026"]).map((d) => d.donor),
    ).toEqual(["B", "C", "D"]);
    expect(getBiggestDonationsInYears(stats, ["2023"])).toEqual([]);
  });
});
