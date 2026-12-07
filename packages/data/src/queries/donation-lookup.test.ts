import type { DonationsDocument } from "@donationwatch/core/lib/api/donations-document";
import type { ReceiverId } from "@donationwatch/core/types/donation";

import { TrackedCountry } from "@donationwatch/core/types/country";
import { DonationField } from "@donationwatch/core/types/donation";
import { describe, expect, test } from "vitest";

import {
  findDonationInShard,
  findDonorDonationsInShard,
  legacyDonorIdFromTable,
} from "./donation-lookup";

// A by-donor shard as the pipeline writes it (ids pinned in core's scheme tests)
const shard: DonationsDocument = {
  donors: [
    ["Winfried Stöcker", null, "dnr_de_b653ekt4vp4ekqzq"],
    ["Other Donor", null, "dnr_de_b000000000000000"],
  ],
  donations: [
    {
      [DonationField.Id]: "2024-0",
      [DonationField.Date]: "2024-03-01",
      [DonationField.Amount]: 50000,
      [DonationField.Receiver]: "CDU" as ReceiverId,
      [DonationField.Address]: { 0: "DE" },
      [DonationField.DonorIndex]: 0,
    },
    {
      [DonationField.Id]: "2024-1",
      [DonationField.Date]: "2024-03-01",
      [DonationField.Amount]: 50000,
      [DonationField.Receiver]: "CDU" as ReceiverId,
      [DonationField.Address]: { 0: "DE" },
      [DonationField.DonorIndex]: 0,
      [DonationField.DuplicateIndex]: 1,
    },
    {
      [DonationField.Id]: "2024-2",
      [DonationField.Date]: "2024-04-01",
      [DonationField.Amount]: 1000,
      [DonationField.Receiver]: "SPD" as ReceiverId,
      [DonationField.Address]: { 0: "DE" },
      [DonationField.DonorIndex]: 1,
    },
  ],
};

describe("findDonationInShard", () => {
  test("finds the row whose computed txn_ id matches", () => {
    const found = findDonationInShard(shard, "txn_de_b7k8g8x493e775fh");
    expect(found?.donation[DonationField.Id]).toBe("2024-1");
    expect(found?.donorId).toBe("dnr_de_b653ekt4vp4ekqzq");
    expect(found?.country).toBe(TrackedCountry.germany);
  });

  test("returns null for an id that is not in the shard", () => {
    expect(findDonationInShard(shard, "txn_de_b000000000000000")).toBeNull();
  });
});

describe("findDonorDonationsInShard", () => {
  test("returns only the donor's donations", () => {
    expect(
      findDonorDonationsInShard(shard, "dnr_de_b653ekt4vp4ekqzq").map(
        (d) => d[DonationField.Id],
      ),
    ).toEqual(["2024-0", "2024-1"]);
  });
});

describe("legacyDonorIdFromTable", () => {
  test("builds the dnr_ id from the shortened sha1 key", () => {
    // the table file for this sha1 is "2"; its key is the next 10 hex chars
    const sha1 = "2d2f0e5b6c1111111111111111111111111111ab";
    expect(
      legacyDonorIdFromTable(TrackedCountry.germany, sha1, {
        d2f0e5b6c1: "b653ekt4vp4ekqzq",
      }),
    ).toBe("dnr_de_b653ekt4vp4ekqzq");
    expect(legacyDonorIdFromTable(TrackedCountry.germany, sha1, {})).toBeNull();
  });
});
