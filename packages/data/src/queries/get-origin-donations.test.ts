import type { CountryConfig } from "@donationwatch/core/types/country-config";
import type { Donation, ReceiverId } from "@donationwatch/core/types/donation";
import type { Party } from "@donationwatch/core/types/party";

import {
  AddressField,
  DonationField,
} from "@donationwatch/core/types/donation";
import { PartyField } from "@donationwatch/core/types/party";
import { describe, expect, test } from "vitest";

import { getOriginDonations } from "./get-origin-donations";

const cdu = "CDU" as ReceiverId;
const spd = "SPD" as ReceiverId;

const makeParty = (id: ReceiverId): Party => ({
  [PartyField.Id]: id,
  [PartyField.Name]: id,
  [PartyField.Short]: id,
  [PartyField.Sum]: 0,
  [PartyField.Color]: "#000000",
  [PartyField.Years]: ["2023", "2024"],
});

const countryConfig = { years: ["2023", "2024"] } as CountryConfig;

const donations: Donation[] = [
  {
    [DonationField.Id]: "1",
    [DonationField.DonorName]: "Alice",
    [DonationField.Amount]: 50_000,
    [DonationField.Date]: "2024-01-10",
    [DonationField.Receiver]: cdu,
    [DonationField.Address]: {
      [AddressField.Country]: "DE",
      [AddressField.State]: "BY",
    },
  },
  {
    [DonationField.Id]: "2",
    [DonationField.DonorName]: "Bob",
    [DonationField.Amount]: 30_000,
    [DonationField.Date]: "2024-02-10",
    [DonationField.Receiver]: cdu,
    [DonationField.Address]: {
      [AddressField.Country]: "DE",
      [AddressField.State]: "BY",
    },
  },
  {
    [DonationField.Id]: "3",
    [DonationField.DonorName]: "Foreign Corp",
    [DonationField.Amount]: 120_000,
    [DonationField.Date]: "2024-03-10",
    [DonationField.Receiver]: cdu,
    [DonationField.Address]: {
      [AddressField.Country]: "CH",
    },
  },
  {
    [DonationField.Id]: "4",
    [DonationField.DonorName]: "Old Donor",
    [DonationField.Amount]: 999_000,
    [DonationField.Date]: "2022-05-01",
    [DonationField.Receiver]: cdu,
    [DonationField.Address]: {
      [AddressField.Country]: "DE",
      [AddressField.State]: "BE",
    },
  },
  {
    [DonationField.Id]: "5",
    [DonationField.DonorName]: "Other Party Donor",
    [DonationField.Amount]: 500_000,
    [DonationField.Date]: "2024-04-01",
    [DonationField.Receiver]: spd,
    [DonationField.Address]: {
      [AddressField.Country]: "DE",
      [AddressField.State]: "BE",
    },
  },
];

describe("getOriginDonations", () => {
  test("groups by s.<state> when state is present and c.<country> otherwise, sorted descending", () => {
    const result = getOriginDonations(countryConfig, donations, [
      makeParty(cdu),
    ]);

    expect(result.count).toBe(3);
    expect(result.sum).toBe(200_000);
    expect(result.sums.map(([key, v]) => [key, v.sum, v.state])).toEqual([
      ["c.CH", 120_000, undefined],
      ["s.BY", 80_000, "BY"],
    ]);
    expect(result.sums[1][1].donations).toHaveLength(2);
  });

  test("respects explicit years override instead of country.years", () => {
    const result = getOriginDonations(
      countryConfig,
      donations,
      [makeParty(cdu)],
      ["2022"],
    );

    expect(result.count).toBe(1);
    expect(result.sum).toBe(999_000);
    expect(result.sums.map(([key]) => key)).toEqual(["s.BE"]);
  });
});
