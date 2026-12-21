import type { CountryConfig } from "../types/country-config";
import type { ReceiverId } from "../types/donation";
import type { Party } from "../types/party";
import type { PartyYearStatsByYear } from "../types/party-stats";

import { PartyField } from "../types/party";
import { PartyStatField } from "../types/party-stats";
import { isYearOnlyDate, toIsoDate } from "./date";
import { Features, hasFeature } from "./features";

export const getLongName = (party: Party): string =>
  party[PartyField.Name] ?? party[PartyField.Short];

export const getPrimaryPartySubPage = (
  countryConfig: Pick<CountryConfig, "features">,
): "donors" | "timeline" =>
  hasFeature(countryConfig, Features.Donors) ? "donors" : "timeline";

export const getPartyAlternateNames = (party: Party): string[] => {
  const longName = getLongName(party);
  return Array.from(
    new Set(
      [party[PartyField.Short], party[PartyField.Abbr]].filter(
        (name): name is string => Boolean(name && name !== longName),
      ),
    ),
  );
};

const escapeRegExp = (value: string): string =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const getPartyFullAndShortName = (party: Party): string => {
  const name = party[PartyField.Name] ?? party[PartyField.Short];
  const abbr =
    party[PartyField.Abbr] ??
    (party[PartyField.Name] ? party[PartyField.Short] : undefined);

  if (abbr && abbr !== name) {
    const abbrPattern = new RegExp(
      `(^|[^\\p{L}\\p{N}])${escapeRegExp(abbr)}([^\\p{L}\\p{N}]|$)`,
      "iu",
    );
    if (!abbrPattern.test(name)) {
      return `${name} (${abbr})`;
    }
  }

  return name;
};

export const yearPartiesHaveYearOnlyDonations = (
  partySums: PartyYearStatsByYear,
  years: string[],
): boolean => {
  return years.some((year) =>
    Object.values(partySums[year] ?? []).some(
      (partyStats) => partyStats[PartyStatField.HasYearOnlyDonations],
    ),
  );
};

export const yearPartiesHaveDatedDonations = (
  partySums: PartyYearStatsByYear,
  years: string[],
): boolean =>
  years.some((year) =>
    Object.values(partySums[year] ?? {}).some((partyStats) => {
      const lastDonation = partyStats[PartyStatField.LastDonation];
      return Boolean(lastDonation) && !isYearOnlyDate(lastDonation);
    }),
  );

export const canShowYearsTimeline = (
  countryConfig: CountryConfig,
  partySums: PartyYearStatsByYear,
  years: string[],
): boolean => {
  if (
    hasFeature(countryConfig, Features.Date) &&
    yearPartiesHaveDatedDonations(partySums, years)
  ) {
    return true;
  }

  // Without dated donations, the timeline falls back to yearly bars, which only
  // makes sense across multiple years.
  return years.length > 1;
};

export const hasYearSums = (
  partySums: PartyYearStatsByYear,
  years: string[],
) => {
  const yearSet = new Set(years);
  for (const [year, sums] of Object.entries(partySums)) {
    if (yearSet.has(year) && Object.keys(sums).length > 0) {
      return true;
    }
  }
  return false;
};

/**
 * Returns the latest donation date across `sums` as published by the source
 * (year-only dates stay `"YYYY"` instead of being padded to December 31).
 */
export const latestPartyStatsDonation = (
  sums: PartyYearStatsByYear,
  filter?: { year?: string; partyId?: ReceiverId },
): string | undefined => {
  let lastDonation: string | undefined = undefined;

  const hasYearFilter = filter?.year !== undefined;
  const hasPartyIdFilter = filter?.partyId !== undefined;

  for (const year in sums) {
    if (hasYearFilter && year !== filter.year) {
      continue;
    }

    const yearSums = sums[year];
    for (const [party, partyStats] of Object.entries(yearSums)) {
      if (hasPartyIdFilter && party !== filter.partyId) {
        continue;
      }

      if (partyStats[PartyStatField.LastDonation]) {
        if (
          !lastDonation ||
          partyStats[PartyStatField.LastDonation] > lastDonation
        ) {
          lastDonation = partyStats[PartyStatField.LastDonation];
        }
      }
    }
  }

  return lastDonation;
};

export const lastPartyStatsDonation = (
  buildTimestamp: number,
  sums: PartyYearStatsByYear,
  filter?: { year?: string; partyId?: ReceiverId },
): string | undefined => {
  let lastDonation = latestPartyStatsDonation(sums, filter);

  if (lastDonation && isYearOnlyDate(lastDonation)) {
    // is just a year, pad it to the end of the year
    lastDonation += "-12-31";
  }

  const buildIsoString = toIsoDate(buildTimestamp);

  if (lastDonation && lastDonation > buildIsoString) {
    // if the last donation is after the build date, use the build date
    lastDonation = buildIsoString;
  }

  return lastDonation;
};
