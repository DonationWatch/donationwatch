import type { Donation, ReceiverId } from "@donationwatch/core/types/donation";

import { donationDocumentToDonations } from "@donationwatch/core/lib/api/donations-document";
import { DonationField } from "@donationwatch/core/types/donation";
import { donationIdFor, parseId } from "@donationwatch/core/utils/entity-id";
import { describe, expect, test } from "vitest";

import { assignDuplicateIndexes } from "./entity-ids";
import { donationsToDonationsDocumentWithDonorIds } from "./util";

const donation = (overrides: Partial<Donation> = {}): Donation => ({
  [DonationField.Id]: "2024-0",
  [DonationField.DonorName]: "Winfried Stöcker",
  [DonationField.Receiver]: "CDU" as ReceiverId,
  [DonationField.Date]: "2024-03-01",
  [DonationField.Amount]: 50000,
  [DonationField.Address]: { 0: "DE" },
  ...overrides,
});

describe("by-donor shard documents", () => {
  const country = { code: "DE" as const };
  const donations = [
    donation(),
    donation({ [DonationField.Id]: "2024-1" }),
    donation({
      [DonationField.Id]: "2024-2",
      [DonationField.DonorName]: "Acme GmbH",
      [DonationField.UBOs]: ["Jane Doe"],
    }),
  ];
  assignDuplicateIndexes(country, donations);
  const document = donationsToDonationsDocumentWithDonorIds(country, donations);

  test("donor tuples carry the pinned dnr_ id", () => {
    expect(document.donors[0]).toEqual([
      "Winfried Stöcker",
      null,
      "dnr_de_b653ekt4vp4ekqzq",
    ]);
  });

  test("ids computed from the shipped document equal the pipeline's ids", () => {
    const pipelineIds = donations.map((d) => donationIdFor(country, d));
    const webIds = donationDocumentToDonations(document).map((d) =>
      donationIdFor(country, d),
    );
    expect(webIds).toEqual(pipelineIds);
    expect(pipelineIds[0]).toBe("txn_de_b4w3ytejee3y14pc");
    expect(pipelineIds[1]).toBe("txn_de_b7k8g8x493e775fh");
  });

  test("every txn_ id points at its donor's shard", () => {
    for (const d of donationDocumentToDonations(document)) {
      const donorId = document.donors.find(
        ([name]) => name === d[DonationField.DonorName],
      )![2];
      expect(parseId(donationIdFor(country, d))!.shard).toBe(
        parseId(donorId)!.shard,
      );
    }
  });
});
