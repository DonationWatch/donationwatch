import type { CountryConfig } from "@donationwatch/core/types/country-config";
import type { ImageLocale } from "@donationwatch/core/utils/locales";

import { TrackedCountry } from "@donationwatch/core/types/country";
import { makeBrand } from "@donationwatch/core/utils/brand";
import { Features } from "@donationwatch/core/utils/features";
import { describe, expect, test } from "vitest";

import type { CreateTranslator } from "../utils";

import {
  buildCountryHeaderStats,
  buildGradientSlices,
  buildLocalizedCountryFooter,
  formatSharePct,
  OG_THEME,
} from "./og-helpers";

const EN = makeBrand<ImageLocale>("en");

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
    features: Features.Donors,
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

  test("presents yearly party totals neither as single donations nor with a donation count", () => {
    const totalsCountry = { ...baseCountry, features: Features.None };
    const { footerSecondary } = buildLocalizedCountryFooter(
      EN,
      mockGetTranslations,
      totalsCountry,
    );
    expect(footerSecondary).toContain("over_min_party_total(");
    expect(footerSecondary).not.toContain("over_min_public_amount(");

    const statLabels = (country: CountryConfig) =>
      buildCountryHeaderStats(EN, mockGetTranslations(), country, 100, 2).map(
        ({ label }) => label.split("(")[0],
      );
    expect(statLabels(baseCountry)).toEqual(["sum", "donation_count"]);
    expect(statLabels(totalsCountry)).toEqual(["sum"]);
  });
});
