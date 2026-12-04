import type { CountryConfig } from "@donationwatch/core/types/country-config";
import type { Donation, ReceiverId } from "@donationwatch/core/types/donation";

import {
  AddressField,
  DonationField,
  DonationType,
} from "@donationwatch/core/types/donation";
import { describe, expect, test } from "vitest";

import { getHistory } from "./get-history";

const countryConfig = { years: ["2023", "2024"] } as CountryConfig;

const donations: Donation[] = [
  {
    [DonationField.Id]: "1",
    [DonationField.DonorName]: "Old Donor",
    [DonationField.Amount]: 10_000,
    [DonationField.Date]: "2022-12-01",
    [DonationField.Receiver]: "CDU" as ReceiverId,
    [DonationField.Address]: { [AddressField.Country]: "DE" },
  },
  {
    [DonationField.Id]: "2",
    [DonationField.DonorName]: "First",
    [DonationField.Amount]: 25_000,
    [DonationField.Date]: "2023-06-01",
    [DonationField.Receiver]: "CDU" as ReceiverId,
    [DonationField.Address]: { [AddressField.Country]: "DE" },
    [DonationField.DonationType]: DonationType.Money,
  },
  {
    [DonationField.Id]: "3",
    [DonationField.DonorName]: "Second",
    [DonationField.Amount]: 50_000,
    [DonationField.Date]: "2024-01-15",
    [DonationField.Receiver]: "SPD" as ReceiverId,
    [DonationField.Address]: { [AddressField.Country]: "DE" },
    [DonationField.OriginalReceiver]: "ActBlue",
  },
];

describe("getHistory", () => {
  test("filters by country.years by default, preserves originalReceiver when set, and reverses order", () => {
    const result = getHistory(countryConfig, donations);

    expect(result).toEqual([
      {
        id: "3",
        donor: "Second",
        amount: 50_000,
        date: "2024-01-15",
        party: "SPD",
        donationType: undefined,
        originalReceiver: "ActBlue",
      },
      {
        id: "2",
        donor: "First",
        amount: 25_000,
        date: "2023-06-01",
        party: "CDU",
        donationType: DonationType.Money,
      },
    ]);
    expect("originalReceiver" in result[1]).toBe(false);
  });

  test("filters using explicit years override", () => {
    const result = getHistory(countryConfig, donations, ["2022"]);
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe("1");
  });
});
