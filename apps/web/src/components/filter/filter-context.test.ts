import type { Donation, ReceiverId } from "@donationwatch/core/types/donation";
import type { Party } from "@donationwatch/core/types/party";

import {
  AddressField,
  DonationField,
  DonationType,
} from "@donationwatch/core/types/donation";
import { PartyField } from "@donationwatch/core/types/party";
import { describe, expect, test } from "vitest";

import { computeFilterBounds } from "./filter-context";

const PARTY_A: Party = {
  [PartyField.Id]: "CDU" as ReceiverId,
  [PartyField.Name]: "Party A",
  [PartyField.Short]: "PA",
  [PartyField.Sum]: 30_000,
  [PartyField.Color]: "#000000",
  [PartyField.Years]: ["2020", "2024"],
};

const makeDonation = (id: string, donationType?: DonationType): Donation => ({
  [DonationField.Id]: id,
  [DonationField.Date]: "2021",
  [DonationField.Amount]: 15_000,
  [DonationField.Receiver]: PARTY_A[PartyField.Id],
  [DonationField.DonorName]: "Donor",
  [DonationField.Address]: { [AddressField.Country]: "DE" },
  ...(donationType !== undefined
    ? { [DonationField.DonationType]: donationType }
    : {}),
});

describe("computeFilterBounds", () => {
  test("counts donations with omitted DonationType as Money", () => {
    const bounds = computeFilterBounds(
      [makeDonation("1"), makeDonation("2", DonationType.DonationsAndFees)],
      [PARTY_A],
      2020,
      2024,
    );

    expect(bounds.availableDonationTypes).toEqual([
      DonationType.Money,
      DonationType.DonationsAndFees,
    ]);
  });

  test("does not include Money when every donation has an explicit non-Money type", () => {
    const bounds = computeFilterBounds(
      [makeDonation("1", DonationType.DonationsAndFees)],
      [PARTY_A],
      2020,
      2024,
    );

    expect(bounds.availableDonationTypes).toEqual([
      DonationType.DonationsAndFees,
    ]);
  });

  test("returns all base donation types including DonationsAndFees when donations are empty", () => {
    const bounds = computeFilterBounds([], [PARTY_A], 2020, 2024);

    expect(bounds.availableDonationTypes).toContain(DonationType.Money);
    expect(bounds.availableDonationTypes).toContain(
      DonationType.DonationsAndFees,
    );
  });
});
