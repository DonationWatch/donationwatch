import { describe, expect, test } from "vitest";

import type { IsoDate } from "../types/brand";

import {
  adjustDays,
  isYearInProgress,
  preliminaryPeriod,
  toIsoDate,
} from "./date";

describe("toIsoDate", () => {
  test("formats Date and epoch ms as YYYY-MM-DD in UTC", () => {
    const d = new Date("2026-12-13T23:59:59Z");
    expect(toIsoDate(d)).toBe("2026-12-13");
    expect(toIsoDate(d.getTime())).toBe("2026-12-13");
  });
});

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

describe("preliminaryPeriod", () => {
  test("is undefined when the country has no preliminary data", () => {
    expect(preliminaryPeriod(["2025", "2026"], undefined)).toBeUndefined();
  });

  test("is undefined when no shown year is preliminary", () => {
    expect(preliminaryPeriod(["2022", "2023"], "2024")).toBeUndefined();
    expect(preliminaryPeriod([], "2024")).toBeUndefined();
  });

  test("names the single preliminary year", () => {
    expect(preliminaryPeriod(["2024", "2025", "2026"], "2026")).toBe("2026");
  });

  test("names the range of preliminary years with an en dash", () => {
    expect(
      preliminaryPeriod(["2022", "2023", "2024", "2025", "2026"], "2024"),
    ).toBe("2024–2026");
  });

  test("does not depend on the order of the years", () => {
    expect(preliminaryPeriod(["2026", "2023", "2025"], "2024")).toBe(
      "2025–2026",
    );
  });
});
