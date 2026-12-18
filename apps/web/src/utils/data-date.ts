import type { IsoDate } from "@donationwatch/core/types/brand";
import type { TrackedCountry } from "@donationwatch/core/types/country";
import type { CountryConfig } from "@donationwatch/core/types/country-config";
import type { PartyYearStatsByYear } from "@donationwatch/data/loader/party-year-stats";

import { toIsoDate } from "@donationwatch/core/utils/date";
import { lastPartyStatsDonation } from "@donationwatch/core/utils/party";
import { getBuild } from "@donationwatch/data/loader/build";

/** ISO date of the country's last data update, as credit lines cite it. */
export const dataDateFor = (country: TrackedCountry): IsoDate =>
  toIsoDate(getBuild(country).t);

/**
 * Whether the years cover the country's latest year, so every data update can
 * still change their pages. A legislative period may end in a future year.
 */
export const includesLatestYear = (
  { years: countryYears }: Pick<CountryConfig, "years">,
  years: string[],
): boolean => {
  const latestYear = countryYears.at(-1);
  return latestYear !== undefined && years.includes(latestYear);
};

/**
 * Last modified date of a years page, shared by its JSON-LD and the sitemap:
 * the last data update while the years are current, the last donation after.
 */
export const yearsLastModified = (
  config: Pick<CountryConfig, "id" | "years">,
  partySums: PartyYearStatsByYear,
  years: string[],
): string | undefined =>
  includesLatestYear(config, years)
    ? dataDateFor(config.id)
    : lastPartyStatsDonation(getBuild(config.id).t, partySums, {
        year: years.at(-1),
      });
