import { describe, expect, test } from "vitest";

import type { ReceiverId } from "../../types/donation";
import type {
  DonationsDocument,
  DonationsDocumentWithoutDonorIds,
} from "./donations-document";

import {
  AddressField,
  DonationField,
  DonationType,
} from "../../types/donation";
import { DonorType } from "../../types/donor";
import {
  donationDocumentDonationToDonation,
  donationDocumentToDonations,
} from "./donations-document";

const sampleDoc: DonationsDocument = {
  donors: [
    ["Alice GmbH", ["Alice Owner"], "donor-alice"],
    ["Bob", null, "donor-bob"],
  ],
  originalReceivers: ["ActBlue", "WinRed"],
  donations: [
    {
      [DonationField.Id]: "d-1",
      [DonationField.Amount]: 50_000,
      [DonationField.Date]: "2024-03-10",
      [DonationField.Receiver]: "CDU" as ReceiverId,
      [DonationField.Address]: { [AddressField.Country]: "DE" },
      [DonationField.DonorIndex]: 0,
      [DonationField.OriginalReceiverIndex]: 0,
      [DonationField.DonorType]: DonorType.Company,
      [DonationField.DonationType]: DonationType.Money,
    },
    {
      [DonationField.Id]: "d-2",
      [DonationField.Amount]: 10_000,
      [DonationField.Date]: "2024-04-01",
      [DonationField.Receiver]: "SPD" as ReceiverId,
      [DonationField.Address]: { [AddressField.Country]: "DE" },
      [DonationField.DonorIndex]: 1,
    },
  ],
};

describe("donationDocumentDonationToDonation", () => {
  test("hydrates donor name, UBOs, and original receiver from indices and strips index fields", () => {
    const result = donationDocumentDonationToDonation(
      sampleDoc,
      sampleDoc.donations[0],
    );

    expect(result[DonationField.DonorName]).toBe("Alice GmbH");
    expect(result[DonationField.UBOs]).toEqual(["Alice Owner"]);
    expect(result[DonationField.OriginalReceiver]).toBe("ActBlue");
    expect(DonationField.DonorIndex in result).toBe(false);
    expect(DonationField.OriginalReceiverIndex in result).toBe(false);
  });

  test("omits UBOs when null and omits originalReceiver when index is undefined", () => {
    const result = donationDocumentDonationToDonation(
      sampleDoc,
      sampleDoc.donations[1],
    );

    expect(result[DonationField.DonorName]).toBe("Bob");
    expect(DonationField.UBOs in result).toBe(false);
    expect(DonationField.OriginalReceiver in result).toBe(false);
  });

  test("supports DonationsDocumentWithoutDonorIds", () => {
    const docWithoutIds: DonationsDocumentWithoutDonorIds = {
      donors: [["Charlie", null]],
      donations: [
        {
          [DonationField.Id]: "d-3",
          [DonationField.Amount]: 5_000,
          [DonationField.Date]: "2024-05-01",
          [DonationField.Receiver]: "FDP" as ReceiverId,
          [DonationField.Address]: { [AddressField.Country]: "DE" },
          [DonationField.DonorIndex]: 0,
        },
      ],
    };

    const result = donationDocumentDonationToDonation(
      docWithoutIds,
      docWithoutIds.donations[0],
    );
    expect(result[DonationField.DonorName]).toBe("Charlie");
    expect(result[DonationField.Amount]).toBe(5_000);
  });

  test("ignores originalReceiverIndex when document has no originalReceivers table", () => {
    const docNoOriginalReceivers: DonationsDocumentWithoutDonorIds = {
      donors: [["Charlie", null]],
      donations: [
        {
          [DonationField.Id]: "d-4",
          [DonationField.Amount]: 1_000,
          [DonationField.Date]: "2024-05-02",
          [DonationField.Receiver]: "FDP" as ReceiverId,
          [DonationField.Address]: { [AddressField.Country]: "DE" },
          [DonationField.DonorIndex]: 0,
          [DonationField.OriginalReceiverIndex]: 0,
        },
      ],
    };

    const result = donationDocumentDonationToDonation(
      docNoOriginalReceivers,
      docNoOriginalReceivers.donations[0],
    );
    expect(DonationField.OriginalReceiver in result).toBe(false);
  });
});

describe("donationDocumentToDonations", () => {
  test("converts all donations when no filter is supplied", () => {
    const result = donationDocumentToDonations(sampleDoc);
    expect(result).toHaveLength(2);
    expect(result.map((d) => d[DonationField.DonorName])).toEqual([
      "Alice GmbH",
      "Bob",
    ]);
  });

  test("applies filter predicate before hydrating", () => {
    const result = donationDocumentToDonations(
      sampleDoc,
      (d) => d[DonationField.Amount] >= 20_000,
    );
    expect(result).toHaveLength(1);
    expect(result[0][DonationField.Id]).toBe("d-1");
    expect(result[0][DonationField.DonorName]).toBe("Alice GmbH");
  });
});
