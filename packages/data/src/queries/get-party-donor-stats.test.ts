import type { Donation, ReceiverId } from "@donationwatch/core/types/donation";

import {
  AddressField,
  DonationField,
  DonationType,
} from "@donationwatch/core/types/donation";
import { DonorType } from "@donationwatch/core/types/donor";
import { smallDonorsPool } from "@donationwatch/core/utils/donor";
import { Features } from "@donationwatch/core/utils/features";
import { describe, expect, test } from "vitest";

import {
  type PartyDonorStatsOptions,
  computePartyDonorStats,
} from "./get-party-donor-stats";

describe("computePartyDonorStats", () => {
  test("counts pooled donors in the totals but not in the rankings", () => {
    const dpp = "DPP" as ReceiverId;
    const donation = (id: string, donor: string, amount: number): Donation => ({
      [DonationField.Id]: id,
      [DonationField.DonorName]: donor,
      [DonationField.DonorType]: DonorType.Individual,
      [DonationField.Amount]: amount,
      [DonationField.Date]: "2024-01-01",
      [DonationField.Receiver]: dpp,
      [DonationField.Address]: { [AddressField.Country]: "TW" },
    });
    const pool = smallDonorsPool("2024", "DPP");
    const stats = computePartyDonorStats(dpp, [
      donation("1", pool, 900),
      donation("2", pool, 900),
      donation("3", "A", 100),
    ])!;

    expect(stats.sum).toBe(1_900);
    expect(stats.topDonors).toEqual([{ name: "A", sum: 100 }]);
    expect(stats.biggestDonor).toEqual({ name: "A", sum: 100 });
    expect(stats.frequentDonor?.name).toBe("A");
    expect(stats.latestYear?.topDonors).toEqual([{ name: "A", sum: 100 }]);
    expect(stats.donorTypesByYear["2024"][DonorType.Individual]).toEqual({
      sum: 1_900,
      count: 3,
      topDonor: { name: "A", sum: 100 },
    });

    const poolOnly = computePartyDonorStats(dpp, [donation("1", pool, 900)])!;
    expect(poolOnly.donorTypesByYear["2024"][DonorType.Individual]).toEqual({
      sum: 900,
      count: 1,
    });
  });

  test("aggregates party donor statistics accurately", () => {
    const cdu = "CDU" as ReceiverId;
    const spd = "SPD" as ReceiverId;
    const stats = computePartyDonorStats(cdu, [
      {
        [DonationField.Id]: "1",
        [DonationField.DonorName]: "Alice",
        [DonationField.DonorType]: DonorType.Individual,
        [DonationField.DonationType]: DonationType.Money,
        [DonationField.Amount]: 10000,
        [DonationField.Date]: "2021-03-10",
        [DonationField.Receiver]: cdu,
        [DonationField.Address]: { [AddressField.Country]: "DE" },
      },
      {
        [DonationField.Id]: "2",
        [DonationField.DonorName]: "Bob GmbH",
        [DonationField.DonorType]: DonorType.Company,
        [DonationField.DonationType]: DonationType.PropertyOrService,
        [DonationField.Amount]: 50000,
        [DonationField.Date]: "2022-05-15",
        [DonationField.Receiver]: cdu,
        [DonationField.Address]: { [AddressField.Country]: "DE" },
      },
      {
        [DonationField.Id]: "3",
        [DonationField.DonorName]: "Alice",
        [DonationField.DonorType]: DonorType.Individual,
        [DonationField.DonationType]: DonationType.Money,
        [DonationField.Amount]: 15000,
        [DonationField.Date]: "2023-01-20",
        [DonationField.Receiver]: cdu,
        [DonationField.Address]: { [AddressField.Country]: "DE" },
      },
      {
        [DonationField.Id]: "4",
        [DonationField.DonorName]: "Other Party Donor",
        [DonationField.DonorType]: DonorType.Individual,
        [DonationField.DonationType]: DonationType.Money,
        [DonationField.Amount]: 99999,
        [DonationField.Date]: "2020-01-01",
        [DonationField.Receiver]: spd,
        [DonationField.Address]: { [AddressField.Country]: "DE" },
      },
    ]);

    expect(stats).not.toBeNull();
    expect(stats?.sum).toBe(75000);
    expect(stats?.count).toBe(3);
    expect(stats?.firstDonationDate).toBe("2021-03-10");
    expect(stats?.topDonors).toEqual([
      { name: "Bob GmbH", sum: 50000 },
      { name: "Alice", sum: 25000 },
    ]);
    expect(stats?.biggestSingularDonation).toEqual({
      amount: 50000,
      donor: "Bob GmbH",
      date: "2022-05-15",
    });
    expect(stats?.biggestDonor).toEqual({
      name: "Bob GmbH",
      sum: 50000,
    });
    expect(stats?.frequentDonor).toEqual({
      name: "Alice",
      count: 2,
      sum: 25000,
    });
    expect(stats?.latestYear).toEqual({
      year: "2023",
      sum: 15000,
      count: 1,
      topDonors: [{ name: "Alice", sum: 15000 }],
    });
    expect(stats?.concentration).toEqual({
      total: 75000,
      namedDonorCount: 2,
      topDonor: { name: "Bob GmbH", sum: 50000 },
      top1Share: 50000 / 75000,
      donorsForHalf: 1,
    });
    expect(stats?.churn).toMatchObject({
      firstYear: "2021",
      comparableYearCount: 2,
      totalNew: 2,
      totalCameBack: 1,
    });
  });

  test("summarizes the latest year with its top three donors", () => {
    const cdu = "CDU" as ReceiverId;
    const donation = (
      id: string,
      donor: string,
      amount: number,
      date: string,
    ): Donation => ({
      [DonationField.Id]: id,
      [DonationField.DonorName]: donor,
      [DonationField.Amount]: amount,
      [DonationField.Date]: date,
      [DonationField.Receiver]: cdu,
      [DonationField.Address]: { [AddressField.Country]: "DE" },
    });

    const stats = computePartyDonorStats(cdu, [
      donation("1", "Old Donor", 900000, "2024-12-31"),
      donation("2", "A", 100, "2025-01-05"),
      donation("3", "B", 400, "2025"),
      donation("4", "C", 300, "2025-06-01"),
      donation("5", "A", 250, "2025-07-01"),
      donation("6", "D", 50, "2025-08-01"),
    ]);

    expect(stats?.latestYear).toEqual({
      year: "2025",
      sum: 1100,
      count: 5,
      topDonors: [
        { name: "B", sum: 400 },
        { name: "A", sum: 350 },
        { name: "C", sum: 300 },
      ],
    });
  });

  test("totals donor types per year with each type's top donor", () => {
    const labour = "LABOUR" as ReceiverId;
    const donation = (
      id: string,
      donor: string,
      donorType: DonorType | undefined,
      amount: number,
      date: string,
    ): Donation => ({
      [DonationField.Id]: id,
      [DonationField.DonorName]: donor,
      ...(donorType === undefined
        ? {}
        : { [DonationField.DonorType]: donorType }),
      [DonationField.Amount]: amount,
      [DonationField.Date]: date,
      [DonationField.Receiver]: labour,
      [DonationField.Address]: { [AddressField.Country]: "GB" },
    });

    const stats = computePartyDonorStats(labour, [
      donation("1", "Unite", DonorType.TradeUnion, 500, "2024-02-01"),
      donation("2", "GMB", DonorType.TradeUnion, 300, "2024-03-01"),
      donation("3", "Unite", DonorType.TradeUnion, 100, "2024-09-01"),
      donation("4", "Jane", DonorType.Individual, 200, "2024-04-01"),
      donation("5", "GMB", DonorType.TradeUnion, 50, "2025"),
      donation("6", "Unknown", undefined, 10, "2025-01-01"),
    ]);

    expect(stats?.donorTypesByYear).toEqual({
      "2024": {
        [DonorType.TradeUnion]: {
          sum: 900,
          count: 3,
          topDonor: { name: "Unite", sum: 600 },
        },
        [DonorType.Individual]: {
          sum: 200,
          count: 1,
          topDonor: { name: "Jane", sum: 200 },
        },
      },
      "2025": {
        [DonorType.TradeUnion]: {
          sum: 50,
          count: 1,
          topDonor: { name: "GMB", sum: 50 },
        },
        [DonorType.Other]: {
          sum: 10,
          count: 1,
          topDonor: { name: "Unknown", sum: 10 },
        },
      },
    });
  });

  describe("electionCycles", () => {
    const cdu = "CDU" as ReceiverId;
    const donation = (
      id: string,
      amount: number,
      date: Donation[DonationField.Date],
    ): Donation => ({
      [DonationField.Id]: id,
      [DonationField.DonorName]: `Donor ${id}`,
      [DonationField.DonorType]: DonorType.Individual,
      [DonationField.DonationType]: DonationType.Money,
      [DonationField.Amount]: amount,
      [DonationField.Date]: date,
      [DonationField.Receiver]: cdu,
      [DonationField.Address]: { [AddressField.Country]: "DE" },
    });
    const donations = [
      donation("1", 100, "2017-01-10"),
      donation("2", 150, "2020-01-10"),
      donation("3", 200, "2021-09-01"),
    ];
    const country: PartyDonorStatsOptions["country"] & {} = {
      minYear: "2000",
      markers: { label: "Election", dates: ["2017-09-24", "2021-09-26"] },
      features: Features.Date,
    };
    const now = new Date("2024-06-01").getTime();

    test("adds the headline of the latest completed cycle", () => {
      const stats = computePartyDonorStats(cdu, donations, { country, now });

      expect(stats?.electionCycles).toEqual({
        latestYear: "2021",
        latestSum: 350,
        finalStretchSum: 200,
        isRecord: true,
      });
    });

    test("is left out when the country has no full dates", () => {
      const stats = computePartyDonorStats(cdu, donations, {
        country: { ...country, features: 0 },
        now,
      });

      expect(stats?.electionCycles).toBeUndefined();
    });

    test("is left out when there is only one cycle to show", () => {
      const stats = computePartyDonorStats(cdu, donations.slice(0, 1), {
        country,
        now,
      });

      expect(stats?.electionCycles).toBeUndefined();
    });

    test("is left out without a country", () => {
      expect(
        computePartyDonorStats(cdu, donations)?.electionCycles,
      ).toBeUndefined();
    });
  });

  describe("originalReceivers", () => {
    const dem = "DEM" as ReceiverId;
    const donation = (id: string, amount: number, via?: string): Donation => ({
      [DonationField.Id]: id,
      [DonationField.DonorName]: `Donor ${id}`,
      [DonationField.Amount]: amount,
      [DonationField.Date]: "2024-03-01",
      [DonationField.Receiver]: dem,
      [DonationField.Address]: { [AddressField.Country]: "US" },
      ...(via ? { [DonationField.OriginalReceiver]: via } : {}),
    });

    test("sums the donations each committee passed on, largest first", () => {
      const stats = computePartyDonorStats(dem, [
        donation("1", 100, "Committee A"),
        donation("2", 300, " Committee B "),
        donation("3", 100, "Committee A"),
        donation("4", 500),
      ]);

      expect(stats?.originalReceivers).toEqual({
        sum: 500,
        committeeCount: 2,
        top: [
          { name: "Committee B", sum: 300, pctOfParty: 0.3 },
          { name: "Committee A", sum: 200, pctOfParty: 0.2 },
        ],
      });
    });

    test("keeps the top five committees and counts all of them", () => {
      const stats = computePartyDonorStats(
        dem,
        [1, 2, 3, 4, 5, 6].map((n) => donation(String(n), n * 10, `C${n}`)),
      );

      expect(stats?.originalReceivers?.committeeCount).toBe(6);
      expect(stats?.originalReceivers?.top.map((c) => c.name)).toEqual([
        "C6",
        "C5",
        "C4",
        "C3",
        "C2",
      ]);
    });

    test("is left out when no donation came through a committee", () => {
      const stats = computePartyDonorStats(dem, [
        donation("1", 100),
        donation("2", 50, "  "),
      ]);

      expect(stats?.originalReceivers).toBeUndefined();
    });
  });

  test("keeps the clock it used, so a later run can reuse it", () => {
    const cdu = "CDU" as ReceiverId;
    const now = new Date("2026-12-31T12:00:00Z").getTime();
    const stats = computePartyDonorStats(
      cdu,
      [
        {
          [DonationField.Id]: "1",
          [DonationField.DonorName]: "Alice",
          [DonationField.Amount]: 100,
          [DonationField.Date]: "2026-05-01",
          [DonationField.Receiver]: cdu,
          [DonationField.Address]: { [AddressField.Country]: "DE" },
        },
      ],
      { now },
    );

    expect(stats?.computedAt).toBe(now);
  });
});
