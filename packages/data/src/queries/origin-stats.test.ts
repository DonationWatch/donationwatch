import type {
  AddressCountryCode,
  TrackedCountry,
} from "@donationwatch/core/types/country";
import type { Donation, ReceiverId } from "@donationwatch/core/types/donation";
import type { Party } from "@donationwatch/core/types/party";

import {
  AddressField,
  DonationField,
} from "@donationwatch/core/types/donation";
import { PartyField } from "@donationwatch/core/types/party";
import { describe, expect, test } from "vitest";

import type { OriginCountry } from "./origin-stats";

import { computeOriginStats, sumOriginBuckets } from "./origin-stats";

const party = (id: string): Party => ({
  [PartyField.Id]: id as ReceiverId,
  [PartyField.Short]: id,
  [PartyField.Sum]: 0,
  [PartyField.Color]: "#000",
  [PartyField.Years]: ["2020", "2025"],
});

const donation = (
  id: string,
  amount: number,
  country: string,
  state?: string,
  receiver = "CDU",
): Donation => ({
  [DonationField.Id]: id,
  [DonationField.DonorName]: `Donor ${id}`,
  [DonationField.Amount]: amount,
  [DonationField.Date]: "2025-01-01",
  [DonationField.Receiver]: receiver as ReceiverId,
  [DonationField.Address]: {
    [AddressField.Country]: country as AddressCountryCode,
    ...(state ? { [AddressField.State]: state } : {}),
  },
});

const germany: OriginCountry = {
  id: "germany" as TrackedCountry,
  code: "DE",
  states: ["BY", "BE"],
  years: ["2025"],
};

describe("computeOriginStats", () => {
  test("splits the donations into states of the country and other countries", () => {
    const stats = computeOriginStats(
      germany,
      [
        donation("1", 100, "DE", "BY"),
        donation("2", 50, "DE", "BY"),
        donation("3", 400, "DE", "BE"),
        donation("4", 30, "CH"),
        donation("5", 20, "AT"),
        donation("6", 15, "AT"),
        donation("7", 999, "DE", "BY", "SPD"),
      ],
      [party("CDU")],
      ["2025"],
    );

    expect(stats).toEqual({
      sum: 615,
      inCountry: [
        { key: "s.BE", state: "BE", country: "DE", sum: 400, count: 1 },
        { key: "s.BY", state: "BY", country: "DE", sum: 150, count: 2 },
      ],
      abroad: [
        { key: "c.AT", country: "AT", sum: 35, count: 2 },
        { key: "c.CH", country: "CH", sum: 30, count: 1 },
      ],
    });
    expect(sumOriginBuckets(stats.inCountry)).toBe(550);
    expect(sumOriginBuckets(stats.abroad)).toBe(65);
  });
});
