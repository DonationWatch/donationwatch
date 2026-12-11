import { describe, expect, test } from "vitest";

import type { IsoDate } from "../types/brand";

import { adjustDays, isYearInProgress } from "./date";

describe("adjustDays", () => {
  test(`works`, async () => {
    const tests: [given: IsoDate, delta: number, expected: IsoDate][] = [
      ["2020-01-01", -1, "2019-12-31"],
      ["2020-01-01", +1, "2020-01-02"],
      ["2020-01-31", +1, "2020-02-01"],
    ];

    tests.forEach(([given, delta, expected]) => {
      expect(adjustDays(given, delta)).toEqual(expected);
    });
  });
});

describe("isYearInProgress", () => {
  const now = new Date("2026-12-07");

  test("is true for the current year only, not after New Year", () => {
    expect(isYearInProgress("2026", now)).toBe(true);
    expect(isYearInProgress("2026", new Date("2027-01-02"))).toBe(false);
  });

  test("is true when a range reaches the current year", () => {
    expect(isYearInProgress(["2025", "2026", "2027"], now)).toBe(true);
    expect(isYearInProgress(["2024", "2025"], now)).toBe(false);
  });
});
