import type { Donation } from "@donationwatch/core/types/donation";

import {
  AddressField,
  DonationField,
} from "@donationwatch/core/types/donation";
import { generateDonorId } from "@donationwatch/core/utils/entity-id";
import { describe, expect, test } from "vitest";

import {
  donationsToDonationsDocumentWithDonorIds,
  donationsToDonationsDocumentWithoutDonorIds,
} from "./util";

const DE = { code: "DE" } as const;

const donation = (overrides: Partial<Donation>): Donation =>
  ({
    [DonationField.Id]: "2024-0",
    [DonationField.Date]: "2024-01-01",
    [DonationField.DonorName]: "Donor A",
    [DonationField.Amount]: 100,
    [DonationField.Receiver]: "ALPHA",
    [DonationField.Address]: { [AddressField.Country]: "DE" },
    ...overrides,
  }) as Donation;

const donations = [
  donation({ [DonationField.OriginalReceiver]: "Committee One" }),
  donation({
    [DonationField.Id]: "2024-1",
    [DonationField.DonorName]: "Donor B",
    [DonationField.UBOs]: ["Owner"],
  }),
  donation({
    [DonationField.Id]: "2024-2",
    [DonationField.OriginalReceiver]: "Committee One",
  }),
];

describe("donations documents", () => {
  test("moves donor names, UBOs and original receivers into shared lists", () => {
    const document = donationsToDonationsDocumentWithDonorIds(DE, donations);

    expect(document.donors).toEqual([
      ["Donor A", null, generateDonorId("DE", "Donor A")],
      ["Donor B", ["Owner"], generateDonorId("DE", "Donor B")],
    ]);
    expect(document.originalReceivers).toEqual(["Committee One"]);
    expect(document.donations).toEqual([
      {
        [DonationField.Id]: "2024-0",
        [DonationField.Date]: "2024-01-01",
        [DonationField.Amount]: 100,
        [DonationField.Receiver]: "ALPHA",
        [DonationField.Address]: { [AddressField.Country]: "DE" },
        [DonationField.DonorIndex]: 0,
        [DonationField.OriginalReceiverIndex]: 0,
      },
      {
        [DonationField.Id]: "2024-1",
        [DonationField.Date]: "2024-01-01",
        [DonationField.Amount]: 100,
        [DonationField.Receiver]: "ALPHA",
        [DonationField.Address]: { [AddressField.Country]: "DE" },
        [DonationField.DonorIndex]: 1,
      },
      {
        [DonationField.Id]: "2024-2",
        [DonationField.Date]: "2024-01-01",
        [DonationField.Amount]: 100,
        [DonationField.Receiver]: "ALPHA",
        [DonationField.Address]: { [AddressField.Country]: "DE" },
        [DonationField.DonorIndex]: 0,
        [DonationField.OriginalReceiverIndex]: 0,
      },
    ]);
  });

  test("the variant without donor ids only differs in the donors list", () => {
    const withIds = donationsToDonationsDocumentWithDonorIds(DE, donations);
    const withoutIds = donationsToDonationsDocumentWithoutDonorIds(
      DE,
      donations,
    );

    expect(withoutIds.donors).toEqual([
      ["Donor A", null],
      ["Donor B", ["Owner"]],
    ]);
    expect(withoutIds.donations).toEqual(withIds.donations);
    expect(withoutIds.originalReceivers).toEqual(withIds.originalReceivers);
  });

  test("does not modify the input donations", () => {
    const before = JSON.stringify(donations);
    donationsToDonationsDocumentWithDonorIds(DE, donations);
    expect(JSON.stringify(donations)).toBe(before);
  });
});
