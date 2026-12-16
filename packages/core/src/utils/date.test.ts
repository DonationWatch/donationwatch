import { describe, expect, test } from "vitest";

import type { IsoDate } from "../types/brand";

import {
  adjustDays,
  currentYear,
  formatIsoDate,
  isYearInProgress,
  parseDmyDate,
  parseRocDate,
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

describe("formatIsoDate", () => {
  test.each([
    ["2024", "3", "7", "2024-03-07"],
    [2024, 12, 31, "2024-12-31"],
    ["2024", "02", "29", "2024-02-29"],
  ] as const)("builds %s-%s-%s", (year, month, day, expected) => {
    expect(formatIsoDate(year, month, day)).toBe(expected);
  });

  test.each([
    ["24", "03", "07"],
    ["2024", "13", "01"],
    ["2023", "02", "29"],
    ["2024", "", "01"],
    ["2024", "1a", "01"],
  ])("throws for %s-%s-%s", (year, month, day) => {
    expect(() => formatIsoDate(year, month, day)).toThrow("Invalid date");
  });
});

describe("parseDmyDate", () => {
  test.each([
    ["07.03.2024", ".", "2024-03-07"],
    ["7/3/2024", "/", "2024-03-07"],
    [" 31.12.2020 ", ".", "2020-12-31"],
  ])("parses %j", (value, separator, expected) => {
    expect(parseDmyDate(value, separator)).toBe(expected);
  });

  test.each([["2024-03-07"], ["07.03"], ["07.03.2024.1"], ["32.01.2024"]])(
    "throws for %j",
    (value) => {
      expect(() => parseDmyDate(value, ".")).toThrow("Invalid date");
    },
  );
});

describe("parseRocDate", () => {
  test.each([
    ["1130101", "2024-01-01"],
    ["1071231", "2018-12-31"],
    ["990315", "2010-03-15"],
  ])("parses %j", (value, expected) => {
    expect(parseRocDate(value)).toBe(expected);
  });

  test.each([["000"], ["0001016"], ["1131301"], ["113-01-01"], [""]])(
    "throws for %j",
    (value) => {
      expect(() => parseRocDate(value)).toThrow("Invalid date");
    },
  );
});

describe("currentYear", () => {
  test("uses the UTC year, like toIsoDate", () => {
    // 23:30 on 31 December in UTC-2 is already 1 January in UTC.
    const now = new Date("2025-01-01T01:30:00Z");
    expect(currentYear(now)).toBe("2025");
    expect(currentYear(now)).toBe(toIsoDate(now).slice(0, 4));
    expect(currentYear(new Date("2024-12-31T23:59:59Z"))).toBe("2024");
  });

  test("accepts an epoch timestamp", () => {
    expect(currentYear(Date.UTC(2023, 5, 1))).toBe("2023");
  });
});

test("isYearInProgress uses the UTC year", () => {
  const newYearUtc = new Date("2025-01-01T00:30:00Z");
  expect(isYearInProgress("2024", newYearUtc)).toBe(false);
  expect(isYearInProgress("2025", newYearUtc)).toBe(true);
});
