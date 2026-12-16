import type { Donation, ReceiverId } from "@donationwatch/core/types/donation";
import type { Party } from "@donationwatch/core/types/party";

import {
  AddressField,
  DonationField,
} from "@donationwatch/core/types/donation";
import {
  AttributionRole,
  PolicyInterestTag,
} from "@donationwatch/core/types/interests";
import { PartyField } from "@donationwatch/core/types/party";
import { smallDonorsPool } from "@donationwatch/core/utils/donor";
import { describe, expect, test } from "vitest";

import {
  computePeriodDonorStats,
  getPeriodDonorStats,
} from "./get-period-donor-stats";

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
  years: ["2023", "2024", "2025", "2026"],
  legislativeYears: [["2024", "2025"]],
  parties: new Set(["CDU", "SPD"] as ReceiverId[]),
};

describe("computePeriodDonorStats", () => {
  test("leaves pooled donors out of the top donors", () => {
    const stats = computePeriodDonorStats(
      [
        donation("1", smallDonorsPool("2025", "CDU"), 900, "2025-01-05"),
        donation("2", "A", 100, "2025-01-05"),
      ],
      scope,
    );

    expect(stats["2025"].topDonors).toEqual([{ name: "A", sum: 100 }]);
  });

  test("counts the donors of a year and ranks its three biggest by total", () => {
    const stats = computePeriodDonorStats(
      [
        donation("1", "A", 100, "2025-01-05"),
        donation("2", "B", 400, "2025"),
        donation("3", "A", 350, "2025-06-01", "SPD"),
        donation("4", "C", 50, "2025-08-01"),
        donation("5", "D", 20, "2025-09-01"),
        donation("6", "E", 900, "2026-02-01"),
      ],
      scope,
    );

    expect(stats["2025"]).toEqual({
      donorCount: 4,
      topDonors: [
        { name: "A", sum: 450 },
        { name: "B", sum: 400 },
        { name: "C", sum: 50 },
      ],
    });
    expect(stats["2026"]).toEqual({
      donorCount: 1,
      topDonors: [{ name: "E", sum: 900 }],
    });
  });

  test("ranks a legislative period by the totals over all its years", () => {
    const stats = computePeriodDonorStats(
      [
        // Steady is second in each year but first over the period
        donation("1", "Steady", 300, "2024-03-01"),
        donation("2", "Steady", 300, "2025-03-01"),
        donation("3", "Once 2024", 500, "2024-05-01"),
        donation("4", "Once 2025", 400, "2025-05-01"),
        donation("5", "Outside", 9000, "2026-01-01"),
      ],
      scope,
    );

    expect(stats["2024-2025"]).toEqual({
      donorCount: 3,
      topDonors: [
        { name: "Steady", sum: 600 },
        { name: "Once 2024", sum: 500 },
        { name: "Once 2025", sum: 400 },
      ],
    });
  });

  test("ignores donations the party year sums ignore", () => {
    const stats = computePeriodDonorStats(
      [
        donation("1", "Unknown party", 9000, "2025-01-01", "OTHER"),
        donation("2", "Unknown year", 9000, "2019-01-01"),
        donation("3", "A", 10, "2025-01-01"),
      ],
      scope,
    );

    expect(stats["2025"]).toEqual({
      donorCount: 1,
      topDonors: [{ name: "A", sum: 10 }],
    });
    expect(stats["2019"]).toBeUndefined();
  });

  test("has no entry for a period without donations", () => {
    const stats = computePeriodDonorStats(
      [donation("1", "A", 10, "2026-01-01")],
      scope,
    );

    expect(stats["2023"]).toBeUndefined();
    expect(stats["2024-2025"]).toBeUndefined();
  });
});

const party = (id: string, years: [string, string]): Party => ({
  [PartyField.Id]: id as ReceiverId,
  [PartyField.Short]: id,
  [PartyField.Sum]: 0,
  [PartyField.Color]: "#000",
  [PartyField.Years]: years,
});

describe("computePeriodDonorStats pageStats", () => {
  test("counts only the parties active in the period, as the page does", () => {
    const stats = computePeriodDonorStats(
      [
        donation("1", "A", 100, "2025-01-05"),
        donation("2", "B", 400, "2025-02-01", "SPD"),
        donation("3", "C", 50, "2024-03-01", "SPD"),
      ],
      {
        ...scope,
        pageStats: {
          partyList: [
            party("CDU", ["2020", "2026"]),
            party("SPD", ["2020", "2024"]),
          ],
        },
      },
    );

    expect(stats["2025"].yearsDonors?.highlights.topDonors).toEqual([
      { donor: "A", amount: 100 },
    ]);
    expect(stats["2024-2025"].yearsDonors?.highlights.donorCount).toBe(3);
    expect(stats["2025"].yearsDonors?.interests).toBeUndefined();
  });

  test("summarizes the interests over every receiver of the period", () => {
    const stats = computePeriodDonorStats(
      [
        donation("1", "A", 100, "2025-01-05"),
        donation("2", "A", 50, "2025-02-01", "Other"),
        donation("3", "B", 400, "2025-03-01"),
      ],
      {
        ...scope,
        pageStats: {
          partyList: [party("CDU", ["2020", "2026"])],
          donorInterests: {
            A: [
              {
                tag: PolicyInterestTag.BankingLending,
                role: AttributionRole.core,
              },
            ],
          },
        },
      },
    );

    expect(stats["2025"].yearsDonors?.interests).toMatchObject({
      total: 550,
      tracked: { core: 150, partial: 0 },
    });
  });

  test("adds no page stats without the pageStats option", () => {
    const stats = computePeriodDonorStats(
      [donation("1", "A", 100, "2025-01-05")],
      scope,
    );
    expect(stats["2025"].yearsDonors).toBeUndefined();
  });
});

describe("getPeriodDonorStats", () => {
  const stats = computePeriodDonorStats(
    [
      donation("1", "A", 100, "2024-01-05"),
      donation("2", "B", 400, "2025-01-05"),
    ],
    scope,
  );

  test("finds a single year and a legislative period", () => {
    expect(getPeriodDonorStats(stats, ["2025"])?.topDonors[0].name).toBe("B");
    expect(getPeriodDonorStats(stats, ["2024", "2025"])?.donorCount).toBe(2);
  });

  test("is undefined for a range that is not precomputed", () => {
    // Per-year top donors cannot be added up to an exact range ranking
    expect(getPeriodDonorStats(stats, ["2025", "2026"])).toBeUndefined();
  });
});
