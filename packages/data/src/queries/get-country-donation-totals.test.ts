import type { ReceiverId } from "@donationwatch/core/types/donation";
import type { PartyYearStatsByYear } from "@donationwatch/core/types/party-stats";

import { PartyStatField } from "@donationwatch/core/types/party-stats";
import { describe, expect, test } from "vitest";

import { getCountryDonationTotals } from "./get-country-donation-totals";

const cdu = "CDU" as ReceiverId;
const spd = "SPD" as ReceiverId;

const stats = (sum: number, count: number) => ({
  [PartyStatField.Sum]: sum,
  [PartyStatField.Count]: count,
  [PartyStatField.LastDonation]: "",
});

describe("getCountryDonationTotals", () => {
  test("sums every party in every year", () => {
    const partySums: PartyYearStatsByYear = {
      "2022": { [cdu]: stats(100_000, 2), [spd]: stats(40_000, 1) },
      "2023": { [cdu]: stats(50_000, 1), [spd]: stats(200_000, 4) },
    };

    expect(getCountryDonationTotals(partySums)).toEqual({
      sum: 390_000,
      count: 8,
      firstYear: "2022",
    });
  });

  test("starts at the first year with a donation", () => {
    const partySums: PartyYearStatsByYear = {
      "2019": {},
      "2020": { [cdu]: stats(0, 0) },
      "2021": { [spd]: stats(12_000, 1) },
    };

    expect(getCountryDonationTotals(partySums)).toEqual({
      sum: 12_000,
      count: 1,
      firstYear: "2021",
    });
  });

  test("has no first year without donations", () => {
    expect(getCountryDonationTotals({})).toEqual({ sum: 0, count: 0 });
  });
});
