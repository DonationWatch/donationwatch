import type { ReceiverId } from "@donationwatch/core/types/donation";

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
  });
});
