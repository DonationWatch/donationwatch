import type {
  TrackedCountry,
  TrackedCountryCode,
} from "@donationwatch/core/types/country";

import {
  COUNTRIES,
  COUNTRY_CODES,
  getCountryName,
} from "@donationwatch/core/utils/countries";

export type CountryRegion = "europe" | "americas" | "africa_asia_oceania";

export const COUNTRY_REGION_ORDER: readonly CountryRegion[] = [
  "europe",
  "americas",
  "africa_asia_oceania",
] as const;

export const COUNTRY_REGION_LABEL_KEY: Record<
  CountryRegion,
  "region_europe" | "region_americas" | "region_africa_asia_oceania"
> = {
  europe: "region_europe",
  americas: "region_americas",
  africa_asia_oceania: "region_africa_asia_oceania",
};

export const COUNTRY_REGIONS: Record<TrackedCountryCode, CountryRegion> = {
  AT: "europe",
  CH: "europe",
  CZ: "europe",
  DE: "europe",
  EE: "europe",
  EU: "europe",
  FI: "europe",
  FR: "europe",
  GE: "europe",
  HR: "europe",
  IT: "europe",
  LT: "europe",
  LV: "europe",
  NL: "europe",
  NO: "europe",
  RS: "europe",
  SE: "europe",
  UA: "europe",
  UK: "europe",
  BR: "americas",
  CA: "americas",
  US: "americas",
  AU: "africa_asia_oceania",
  TW: "africa_asia_oceania",
  ZA: "africa_asia_oceania",
};

export interface CountryListItem {
  id: TrackedCountry;
  code: TrackedCountryCode;
  name: string;
  region: CountryRegion;
}

export function getSortedCountries(
  locale: string,
  tCountries: (key: TrackedCountryCode) => string,
): CountryListItem[] {
  return [...COUNTRIES]
    .map((id) => {
      const code = COUNTRY_CODES[id];
      return {
        id,
        code,
        name: getCountryName({ code }, tCountries),
        region: COUNTRY_REGIONS[code],
      };
    })
    .toSorted((a, b) => a.name.localeCompare(b.name, locale));
}

export function groupCountriesByRegion(
  countries: readonly CountryListItem[],
): Record<CountryRegion, CountryListItem[]> {
  const byRegion: Record<CountryRegion, CountryListItem[]> = {
    europe: [],
    americas: [],
    africa_asia_oceania: [],
  };
  for (const country of countries) {
    byRegion[country.region].push(country);
  }
  return byRegion;
}
