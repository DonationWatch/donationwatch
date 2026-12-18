import type { PartyYearStatsByYear } from "@donationwatch/data/loader/party-year-stats";

import { TrackedCountry } from "@donationwatch/core/types/country";
import { PartyStatField } from "@donationwatch/core/types/party-stats";
import { describe, expect, test } from "vitest";

import {
  dataDateFor,
  includesLatestYear,
  yearsLastModified,
} from "@/utils/data-date";

const country = {
  id: TrackedCountry.germany,
  years: ["2024", "2025", "2026"],
};

const sums = {
  "2024": { spd: { [PartyStatField.LastDonation]: "2024-11-05" } },
  "2025": { spd: { [PartyStatField.LastDonation]: "2025-03-01" } },
  "2026": {},
} as unknown as PartyYearStatsByYear;

describe("includesLatestYear", () => {
  test.each([
    { years: ["2026"], expected: true },
    { years: ["2025", "2026"], expected: true },
    { years: ["2026", "2027", "2028", "2029"], expected: true },
    { years: ["2025"], expected: false },
    { years: ["2024", "2025"], expected: false },
  ])("$years -> $expected", ({ years, expected }) => {
    expect(includesLatestYear(country, years)).toBe(expected);
  });

  test("is false for a country without years", () => {
    expect(includesLatestYear({ years: [] }, ["2026"])).toBe(false);
  });
});

describe("yearsLastModified", () => {
  test("uses the data date for a period that ends in a future year", () => {
    expect(
      yearsLastModified(country, sums, ["2026", "2027", "2028", "2029"]),
    ).toBe(dataDateFor(TrackedCountry.germany));
  });

  test("uses the data date for a latest year without donations", () => {
    expect(yearsLastModified(country, sums, ["2026"])).toBe(
      dataDateFor(TrackedCountry.germany),
    );
  });

  test("uses the last donation for past years", () => {
    expect(yearsLastModified(country, sums, ["2024"])).toBe("2024-11-05");
    expect(yearsLastModified(country, sums, ["2024", "2025"])).toBe(
      "2025-03-01",
    );
  });
});
