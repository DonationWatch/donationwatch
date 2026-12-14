import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";

import type { CountryConfig } from "../types/country-config";
import type { BrowserBasedLocale } from "./locales";

import { TrackedCountry } from "../types/country";
import { makeBrand } from "./brand";
import { COUNTRY_CONFIG } from "./country-config";
import { dateDiffInDays } from "./date";
import {
  formatCountryCurrency,
  formatDate,
  formatDonationDate,
  formatMediumDate,
  formatMonthNames,
  formatPercentFormat,
  formatRelativeDate,
  formatTwoDigitDate,
  formatWeekdayNames,
  formatWholeCountryCurrency,
  formatYearsRange,
} from "./formatter";

// Static locales branded as BrowserBasedLocale for unit testing formatters.
const EN = makeBrand<BrowserBasedLocale>("en");
const DE = makeBrand<BrowserBasedLocale>("de");

test("format EUR", () => {
  const countryConfig = COUNTRY_CONFIG[TrackedCountry.germany] as CountryConfig;

  expect(formatCountryCurrency(EN, 0, countryConfig)).toBe("€0.00");
  expect(formatCountryCurrency(EN, 100, countryConfig)).toBe("€100.00");

  expect(formatCountryCurrency(DE, 1, countryConfig)).toBe("1,00 €");
  expect(formatCountryCurrency(DE, 200, countryConfig)).toBe("200,00 €");
});

test("format whole currency amounts for prose", () => {
  const countryConfig = COUNTRY_CONFIG[
    TrackedCountry.unitedkingdom
  ] as CountryConfig;

  expect(formatWholeCountryCurrency(EN, 151545093.49, countryConfig)).toBe(
    "£151,545,093",
  );
  expect(formatWholeCountryCurrency(DE, 4947942.63, countryConfig)).toBe(
    "4.947.943\u00a0£",
  );
});

test("format CHF", () => {
  const countryConfig = COUNTRY_CONFIG[
    TrackedCountry.switzerland
  ] as CountryConfig;

  expect(formatCountryCurrency(EN, 0, countryConfig)).toBe("CHF 0.00");
  expect(formatCountryCurrency(EN, 100, countryConfig)).toBe("CHF 100.00");

  expect(formatCountryCurrency(DE, 1, countryConfig)).toBe("1,00 CHF");
  expect(formatCountryCurrency(DE, 200, countryConfig)).toBe("200,00 CHF");
});

test("formatDate", () => {
  const date1 = new Date("2023-11-15T08:31:57.418Z");
  const date2 = new Date("2023-11-11T08:31:57.418Z").getTime();

  expect(formatDate(EN, date1)).toBe("November 15, 2023");
  expect(formatDate(EN, date2)).toBe("November 11, 2023");

  expect(formatDate(DE, date1)).toBe("15. November 2023");
  expect(formatDate(DE, date2)).toBe("11. November 2023");
});

test("formatTwoDigitDate", () => {
  const date1 = new Date("2023-11-15T08:31:57.418Z");
  const date2 = new Date("2023-11-11T08:31:57.418Z").getTime();

  expect(formatTwoDigitDate(EN, date1)).toBe("11/15/23");
  expect(formatTwoDigitDate(EN, date2)).toBe("11/11/23");

  expect(formatTwoDigitDate(DE, date1)).toBe("15.11.23");
  expect(formatTwoDigitDate(DE, date2)).toBe("11.11.23");
});

test("formatRelativeDate", () => {
  const date1 = new Date("2023-11-15T08:31:57.418Z");
  const date2 = new Date("2023-11-11T08:31:57.418Z");
  const diff = dateDiffInDays(date1, date2);

  expect(formatRelativeDate(EN, diff, "days")).toBe("4 days ago");

  expect(formatRelativeDate(DE, diff, "days")).toBe("vor 4 Tagen");
});

test("formatRelativeDate today", () => {
  const date1 = new Date("2023-11-15T08:31:57.418Z");
  const date2 = new Date("2023-11-15T12:31:57.418Z");
  const diff = dateDiffInDays(date1, date2);

  expect(formatRelativeDate(EN, diff, "days")).toBe("");
  expect(formatRelativeDate(DE, diff, "days")).toBe("");
});

test("formatPercentFormat", () => {
  expect(formatPercentFormat(EN, 0.5)).toBe("50%");
  expect(formatPercentFormat(EN, 0.25)).toBe("25%");

  expect(formatPercentFormat(DE, 0.5)).toBe("50 %");
  expect(formatPercentFormat(DE, 0.25)).toBe("25 %");
});

test("formatYearsRange", () => {
  expect(formatYearsRange([])).toBe("");
  expect(formatYearsRange(["2010"])).toBe("2010");
  expect(formatYearsRange(["2010", "2011"])).toBe("2010 - 2011");
  expect(formatYearsRange(["2010", "2011", "2012"])).toBe("2010 - 2012");
});

describe("formatDonationDate", () => {
  // West of UTC, a naive `new Date("2026-05-09")` reads as 8 May local time.
  beforeAll(() => {
    vi.stubEnv("TZ", "America/Los_Angeles");
  });
  afterAll(() => {
    vi.unstubAllEnvs();
  });

  test("returns year-only dates as the year", () => {
    expect(formatDonationDate(EN, "2025")).toBe("2025");
    expect(formatDonationDate(DE, "2025", "twoDigit")).toBe("2025");
  });

  test("formats ISO dates as the published calendar date", () => {
    expect(formatDonationDate(EN, "2026-05-09")).toBe("May 9, 2026");
    expect(formatDonationDate(DE, "2026-05-09")).toBe("9. Mai 2026");
    expect(formatDonationDate(EN, "2026-01-01", "twoDigit")).toBe("01/01/26");
    expect(formatDonationDate(EN, "2026-01-01", "year")).toBe("2026");
    expect(formatDonationDate(EN, "2026-03", "monthYear")).toBe("March 2026");
  });
});

describe("formatMediumDate", () => {
  // West of UTC, a naive `new Date("2026-10-26")` reads as 25 October local time.
  beforeAll(() => {
    vi.stubEnv("TZ", "America/Los_Angeles");
  });
  afterAll(() => {
    vi.unstubAllEnvs();
  });

  test("formats ISO dates as the given calendar date", () => {
    expect(formatMediumDate("en", "2026-10-26")).toBe("Oct 26, 2026");
    expect(formatMediumDate("de", "2026-01-01")).toBe("01.01.2026");
  });
});

describe("formatMonthNames and formatWeekdayNames", () => {
  test("list month names from January", () => {
    const months = formatMonthNames("en", "long");
    expect(months).toHaveLength(12);
    expect([months[0], months[11]]).toEqual(["January", "December"]);
    expect(formatMonthNames("de", "long")[2]).toBe("März");
  });

  test("list weekday names from Sunday", () => {
    expect(formatWeekdayNames("en", "long")).toEqual([
      "Sunday",
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday",
    ]);
    expect(formatWeekdayNames("en", "short")[1]).toBe("Mon");
  });
});
