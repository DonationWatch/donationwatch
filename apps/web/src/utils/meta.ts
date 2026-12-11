import type { AlternateURLs } from "next/dist/lib/metadata/types/alternative-urls-types";
import type { OpenGraph } from "next/dist/lib/metadata/types/opengraph-types";
import type { Twitter } from "next/dist/lib/metadata/types/twitter-types";

import {
  BASE_URL,
  SITE_NAME,
  TWITTER_SITE,
} from "@donationwatch/core/utils/config";
import { CONST_LOCALES } from "@donationwatch/core/utils/locales";

export const isCanonicalYearRange = (
  years: readonly string[],
  countryConfig: { legislativeYears?: readonly (readonly string[])[] },
): boolean => {
  if (years.length <= 1) return true;

  return (countryConfig.legislativeYears ?? []).some(
    (legYears) =>
      legYears.length === years.length &&
      legYears[0] === years[0] &&
      legYears.at(-1) === years.at(-1),
  );
};

// Search engines cut meta descriptions at about this length
export const META_DESCRIPTION_MAX_LENGTH = 160;

/**
 * Appends to `base`, from each group, the first sentence that still fits in
 * `maxLength`. Order sentences in a group from most to least detailed, e.g.
 * three top donors, then two, then one.
 */
export const fitMetaDescription = (
  base: string,
  groups: readonly (readonly string[])[],
  maxLength = META_DESCRIPTION_MAX_LENGTH,
): string => {
  let description = base;
  for (const group of groups) {
    const sentence = group.find(
      (candidate) => `${description} ${candidate}`.length <= maxLength,
    );
    if (sentence) description = `${description} ${sentence}`;
  }
  return description;
};

export const generateAlternates = (
  path?: string,
): Required<Pick<AlternateURLs, "canonical" | "languages">> => {
  const alternates: Required<Pick<AlternateURLs, "canonical" | "languages">> = {
    canonical: "./",
    languages: {},
  };

  CONST_LOCALES.forEach((locale) => {
    alternates.languages[locale] =
      `${BASE_URL}/${locale}${path ? `/${path}` : ""}`;
  });
  alternates.languages["x-default"] = `${BASE_URL}/en${path ? `/${path}` : ""}`;

  return alternates;
};

export const baseOpenGraph = (openGraph?: OpenGraph): OpenGraph => {
  return {
    siteName: SITE_NAME,
    type: "website",
    ...openGraph,
  };
};

export const baseTwitter = (twitter?: Twitter): Twitter => {
  return {
    site: TWITTER_SITE,
    ...twitter,
  };
};
