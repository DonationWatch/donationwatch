import type { Donation, ReceiverId } from "@donationwatch/core/types/donation";

import {
  AddressField,
  DonationField,
} from "@donationwatch/core/types/donation";
import { smallDonorsPool } from "@donationwatch/core/utils/donor";
import { describe, expect, test } from "vitest";

import { summarizeYearsDonors } from "./years-donor-highlights";

const donation = (
  donor: string,
  amount: number,
  date: string,
  receiver = "CDU",
): Donation => ({
  [DonationField.Id]: `${donor}-${amount}-${date}-${receiver}`,
  [DonationField.DonorName]: donor,
  [DonationField.Amount]: amount,
  [DonationField.Date]: date,
  [DonationField.Receiver]: receiver as ReceiverId,
  [DonationField.Address]: { [AddressField.Country]: "DE" },
});

const parties = new Set<ReceiverId>(["CDU", "SPD", "FDP"] as ReceiverId[]);

describe("summarizeYearsDonors", () => {
  test("leaves pooled donors out of the rankings", () => {
    const pool = smallDonorsPool("2025", "CDU");
    const highlights = summarizeYearsDonors(
      [
        donation(pool, 900, "2025-01-01"),
        donation(pool, 900, "2025-01-02"),
        donation("A", 100, "2025-01-01"),
      ],
      ["2025"],
      parties,
    );

    expect(highlights.topDonors).toEqual([{ donor: "A", amount: 100 }]);
    expect(highlights.biggestDonor).toEqual({ donor: "A", amount: 100 });
    expect(highlights.mostDonations).toEqual({
      donor: "A",
      count: 1,
      sum: 100,
    });
  });

  test("derives the lead text facts of the selected years and parties", () => {
    const highlights = summarizeYearsDonors(
      [
        donation("A", 100, "2025-01-01"),
        donation("A", 100, "2025-02-01"),
        donation("A", 100, "2025-03-01"),
        donation("B", 500, "2025-01-01"),
        donation("C", 50, "2025-01-01", "SPD"),
        donation("C", 60, "2025-01-01", "FDP"),
        donation("D", 9_000, "2024-01-01"),
        donation("E", 9_000, "2025-01-01", "AfD"),
      ],
      ["2025"],
      parties,
    );

    expect(highlights).toEqual({
      donorCount: 3,
      topDonors: [
        { donor: "B", amount: 500 },
        { donor: "A", amount: 300 },
        { donor: "C", amount: 110 },
      ],
      biggestDonor: { donor: "B", amount: 500 },
      mostDonations: { donor: "A", count: 3, sum: 300 },
      mostUniqueParties: { donor: "C", count: 2, sum: 110 },
      partyCountBuckets: [
        { parties: 1, donors: 2 },
        { parties: 2, donors: 1 },
      ],
    });
  });

  test("leaves out the facts without a match", () => {
    expect(
      summarizeYearsDonors([donation("A", 100, "2025")], ["2025"], parties),
    ).toEqual({
      donorCount: 1,
      topDonors: [{ donor: "A", amount: 100 }],
      biggestDonor: { donor: "A", amount: 100 },
      mostDonations: { donor: "A", count: 1, sum: 100 },
      partyCountBuckets: [{ parties: 1, donors: 1 }],
    });
  });
});
