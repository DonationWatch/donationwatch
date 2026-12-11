import type { Donation, ReceiverId } from "@donationwatch/core/types/donation";

import {
  AddressField,
  DonationField,
  DonationType,
} from "@donationwatch/core/types/donation";
import { DonorType } from "@donationwatch/core/types/donor";
import { describe, expect, test } from "vitest";

import { computePartyDonorStats } from "./get-party-donor-stats";

describe("computePartyDonorStats", () => {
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
});
