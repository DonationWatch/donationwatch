import type { CountryConfig } from "@donationwatch/core/types/country-config";

import { describe, expect, test } from "vitest";

import {
  cdu,
  donations,
  fdp,
  makeParty,
  parties,
  partyYearSums,
  spd,
} from "./party-year-sums.test-fixtures";
import { getPartiesSum, sumDonationsByParty } from "./years-overview-stats";

describe("getPartiesSum", () => {
  test("aggregates sums and counts for selected years and parties sorted descending", () => {
    const result = getPartiesSum(
      {} as CountryConfig,
      partyYearSums,
      [makeParty("CDU"), makeParty("SPD"), makeParty("FDP")],
      ["2022", "2023"],
    );

    expect(result.sum).toBe(390_000);
    expect(result.count).toBe(8);
    expect(result.sums).toEqual([
      [spd, { sum: 240_000, count: 5 }],
      [cdu, { sum: 150_000, count: 3 }],
      [fdp, { sum: 0, count: 0 }],
    ]);
  });

  test("ignores parties not in the requested party list and years not in the filter", () => {
    const result = getPartiesSum(
      {} as CountryConfig,
      partyYearSums,
      [makeParty("CDU")],
      ["2022"],
    );

    expect(result.sum).toBe(100_000);
    expect(result.count).toBe(2);
    expect(result.sums).toEqual([[cdu, { sum: 100_000, count: 2 }]]);
  });
});

describe("sumDonationsByParty", () => {
  test("matches getPartiesSum over the same donations", () => {
    const years = ["2022", "2023"];
    const fromYearSums = getPartiesSum(
      { years } as CountryConfig,
      partyYearSums,
      parties,
      years,
    );

    expect(sumDonationsByParty(donations, parties)).toEqual({
      sum: fromYearSums.sum,
      sums: fromYearSums.sums,
    });
  });
});
