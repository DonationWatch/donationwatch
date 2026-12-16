import { describe, expect, test } from "vitest";

import {
  fitMetaDescription,
  generateAlternates,
  isCanonicalYearRange,
} from "@/utils/meta";

test("generateAlternates", () => {
  expect(generateAlternates()).toEqual({
    canonical: `./`,
    languages: {
      cs: "https://donation.watch/cs",
      de: "https://donation.watch/de",
      en: "https://donation.watch/en",
      nl: "https://donation.watch/nl",
      lv: "https://donation.watch/lv",
      et: "https://donation.watch/et",
      hr: "https://donation.watch/hr",
      no: "https://donation.watch/no",
      uk: "https://donation.watch/uk",
      fr: "https://donation.watch/fr",
      pt: "https://donation.watch/pt",
      it: "https://donation.watch/it",
      "x-default": "https://donation.watch/en",
    },
  });

  expect(generateAlternates("foo")).toEqual({
    canonical: `./`,
    languages: {
      cs: "https://donation.watch/cs/foo",
      de: "https://donation.watch/de/foo",
      en: "https://donation.watch/en/foo",
      nl: "https://donation.watch/nl/foo",
      lv: "https://donation.watch/lv/foo",
      et: "https://donation.watch/et/foo",
      hr: "https://donation.watch/hr/foo",
      no: "https://donation.watch/no/foo",
      uk: "https://donation.watch/uk/foo",
      fr: "https://donation.watch/fr/foo",
      pt: "https://donation.watch/pt/foo",
      it: "https://donation.watch/it/foo",
      "x-default": "https://donation.watch/en/foo",
    },
  });

  expect(generateAlternates("foo/bar/baz")).toEqual({
    canonical: `./`,
    languages: {
      cs: "https://donation.watch/cs/foo/bar/baz",
      de: "https://donation.watch/de/foo/bar/baz",
      en: "https://donation.watch/en/foo/bar/baz",
      nl: "https://donation.watch/nl/foo/bar/baz",
      lv: "https://donation.watch/lv/foo/bar/baz",
      et: "https://donation.watch/et/foo/bar/baz",
      hr: "https://donation.watch/hr/foo/bar/baz",
      no: "https://donation.watch/no/foo/bar/baz",
      uk: "https://donation.watch/uk/foo/bar/baz",
      fr: "https://donation.watch/fr/foo/bar/baz",
      pt: "https://donation.watch/pt/foo/bar/baz",
      it: "https://donation.watch/it/foo/bar/baz",
      "x-default": "https://donation.watch/en/foo/bar/baz",
    },
  });
});

test("isCanonicalYearRange", () => {
  const config = {
    legislativeYears: [
      ["2020", "2021", "2022", "2023", "2024"],
      ["2025", "2026", "2027", "2028", "2029"],
    ],
  };

  expect(isCanonicalYearRange(["2024"], config)).toBe(true);
  expect(
    isCanonicalYearRange(["2020", "2021", "2022", "2023", "2024"], config),
  ).toBe(true);
  expect(
    isCanonicalYearRange(
      ["2019", "2020", "2021", "2022", "2023", "2024", "2025"],
      config,
    ),
  ).toBe(false);
  expect(isCanonicalYearRange(["2021", "2022"], config)).toBe(false);
  expect(isCanonicalYearRange(["2021", "2022"], {})).toBe(false);
});

describe("fitMetaDescription", () => {
  test("adds the first sentence of each group that still fits", () => {
    expect(
      fitMetaDescription(
        "Base.",
        [
          ["Too long for the limit.", "Short."],
          ["Never fits at all."],
          ["End."],
        ],
        20,
      ),
    ).toBe("Base. Short. End.");
  });

  test("keeps the base when nothing fits", () => {
    expect(fitMetaDescription("Base.", [["Way too long."]], 8)).toBe("Base.");
  });
});
