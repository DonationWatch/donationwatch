import type { CountryConfig } from "@donationwatch/core/types/country-config";
import type { ImageLocale } from "@donationwatch/core/utils/locales";

import { TrackedCountry } from "@donationwatch/core/types/country";
import { makeBrand } from "@donationwatch/core/utils/brand";
import { describe, expect, test } from "vitest";

import type { CreateTranslator } from "../utils";

import {
  buildGradientSlices,
  buildLocalizedCountryFooter,
  formatSharePct,
  hexWithAlpha,
  niceAxisTicks,
  OG_THEME,
  resolvePartyColor,
  truncateText,
} from "./og-helpers";

const EN = makeBrand<ImageLocale>("en");

describe("hexWithAlpha", () => {
  test("converts 6-digit and 3-digit hex colors to rgba", () => {
    expect(hexWithAlpha("#4338ca", 0.5)).toBe("rgba(67, 56, 202, 0.5)");
    expect(hexWithAlpha("#f0a", 0.25)).toBe("rgba(255, 0, 170, 0.25)");
    expect(hexWithAlpha("000000", 1)).toBe("rgba(0, 0, 0, 1)");
  });

  test("returns original string for invalid or partially non-hex inputs", () => {
    expect(hexWithAlpha("not-a-color", 0.5)).toBe("not-a-color");
    expect(hexWithAlpha("#12345", 0.5)).toBe("#12345");
    expect(hexWithAlpha("#zzzzzz", 0.5)).toBe("#zzzzzz");
    expect(hexWithAlpha("#12345z", 0.5)).toBe("#12345z");
  });
});

describe("resolvePartyColor", () => {
  test("returns given color unless undefined or placeholder magenta", () => {
    expect(resolvePartyColor("#1d4ed8")).toBe("#1d4ed8");
    const fallback = resolvePartyColor(undefined);
    expect(fallback).toBeTruthy();
    expect(resolvePartyColor("#FF00FF")).toBe(fallback);
    expect(resolvePartyColor("#ff00ff")).toBe(fallback);
  });
});

describe("truncateText", () => {
  test("keeps strings within maxLen unchanged", () => {
    expect(truncateText("Short", 10)).toBe("Short");
    expect(truncateText("Exact", 5)).toBe("Exact");
  });

  test("truncates with ellipsis and trims trailing whitespace before ellipsis", () => {
    expect(truncateText("Hello   world", 10)).toBe("Hello...");
    expect(truncateText("LongPartyName", 8)).toBe("LongP...");
  });

  test("handles tiny maxLen <= 3 without adding ellipsis", () => {
    expect(truncateText("Hello", 3)).toBe("Hel");
    expect(truncateText("Hello", 0)).toBe("");
  });
});

describe("niceAxisTicks", () => {
  test("returns [0, 1] fallback for non-positive max values", () => {
    expect(niceAxisTicks(0)).toEqual({ niceMax: 1, ticks: [0, 1] });
    expect(niceAxisTicks(-50)).toEqual({ niceMax: 1, ticks: [0, 1] });
  });

  test("rounds up to clean axis steps covering maxValue", () => {
    const res100 = niceAxisTicks(100, 4);
    expect(res100.niceMax).toBe(100);
    expect(res100.ticks).toEqual([0, 25, 50, 75, 100]);

    const res83 = niceAxisTicks(83, 4);
    expect(res83.niceMax).toBeGreaterThanOrEqual(83);
    expect(res83.ticks[0]).toBe(0);
    expect(res83.ticks.at(-1)).toBe(res83.niceMax);
  });
});

describe("formatSharePct", () => {
  test("formats zero, sub-1%, and rounded percentages", () => {
    expect(formatSharePct(0, 100)).toBe("0%");
    expect(formatSharePct(50, 0)).toBe("0%");
    expect(formatSharePct(1, 1000)).toBe("<1%");
    expect(formatSharePct(1, 4)).toBe("25%");
    expect(formatSharePct(2, 3)).toBe("67%");
  });
});

describe("buildGradientSlices", () => {
  test("returns single brandPrimary fallback when total is zero or empty", () => {
    expect(buildGradientSlices([])).toEqual([
      { color: OG_THEME.brandPrimary, width: 100 },
    ]);
    expect(buildGradientSlices([{ color: "#111", value: 0 }])).toEqual([
      { color: OG_THEME.brandPrimary, width: 100 },
    ]);
  });

  test("filters non-positive items and computes proportional widths", () => {
    const slices = buildGradientSlices([
      { color: "#f00", value: 75 },
      { color: "#0f0", value: 0 },
      { color: "#00f", value: 25 },
    ]);

    expect(slices).toEqual([
      { color: "#f00", width: 75 },
      { color: "#00f", width: 25 },
    ]);
  });

  test("rolls items beyond maxSlices into a trailing neutralSlice", () => {
    const slices = buildGradientSlices(
      [
        { color: "#1", value: 50 },
        { color: "#2", value: 30 },
        { color: "#3", value: 15 },
        { color: "#4", value: 5 },
      ],
      2,
    );

    expect(slices).toEqual([
      { color: "#1", width: 50 },
      { color: "#2", width: 30 },
      { color: OG_THEME.neutralSlice, width: 20 },
    ]);
  });
});

describe("buildLocalizedCountryFooter", () => {
  const mockGetTranslations = (() =>
    (key: string, values?: Record<string, unknown>) =>
      `${key}(${JSON.stringify(values ?? {})})`) as unknown as CreateTranslator;

  const baseCountry = {
    id: TrackedCountry.germany,
    currency: "EUR",
    minYear: "2010",
    years: ["2023", "2024", "2025", "2026"],
    minPublicDonationAmount: 35_000,
    source: { name: "Deutscher Bundestag", url: "https://example.com" },
  } as CountryConfig;

  test.each([
    [{ count: -1, sum: 50_000 }, '"type":"sum"'],
    [{ count: 5, sum: -1 }, '"type":"count"'],
    [{ count: 5, sum: 50_000 }, '"type":"both"'],
  ])(
    "maps knownPartyRequirements %j to expected threshold type",
    (knownPartyRequirements, expectedFragment) => {
      const { footerSecondary } = buildLocalizedCountryFooter(
        EN,
        mockGetTranslations,
        { ...baseCountry, knownPartyRequirements },
      );

      expect(footerSecondary).toContain("over_threshold(");
      expect(footerSecondary).toContain(expectedFragment);
    },
  );

  test("names the preliminary period only when the country has one", () => {
    const withoutPrelim = buildLocalizedCountryFooter(
      EN,
      mockGetTranslations,
      baseCountry,
    );
    expect(withoutPrelim.footerSecondary).not.toContain("prelim_data(");

    const oneYear = buildLocalizedCountryFooter(EN, mockGetTranslations, {
      ...baseCountry,
      preliminaryDataSince: "2026",
    });
    expect(oneYear.footerSecondary).toContain('prelim_data({"period":"2026"})');

    const manyYears = buildLocalizedCountryFooter(EN, mockGetTranslations, {
      ...baseCountry,
      preliminaryDataSince: "2024",
    });
    expect(manyYears.footerSecondary).toContain(
      'prelim_data({"period":"2024–2026"})',
    );
  });

  test("leaves the preliminary note out when no tracked year is preliminary", () => {
    const { footerSecondary } = buildLocalizedCountryFooter(
      EN,
      mockGetTranslations,
      { ...baseCountry, preliminaryDataSince: "2027" },
    );
    expect(footerSecondary).not.toContain("prelim_data(");
  });

  test("joins the secondary footer parts with a middle dot", () => {
    const { footerSecondary } = buildLocalizedCountryFooter(
      EN,
      mockGetTranslations,
      {
        ...baseCountry,
        knownPartyRequirements: { count: 5, sum: -1 },
        preliminaryDataSince: "2026",
      },
    );
    expect(
      footerSecondary.split(" · ").map((part) => part.split("(")[0]),
    ).toEqual(["over_min_public_amount", "over_threshold", "prelim_data"]);
  });
});
