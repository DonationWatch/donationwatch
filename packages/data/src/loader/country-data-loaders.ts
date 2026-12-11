import "server-only";
import type { TrackedCountry } from "@donationwatch/core/types/country";
import type { CountryConfig } from "@donationwatch/core/types/country-config";
import type { Donation } from "@donationwatch/core/types/donation";
import type { Party } from "@donationwatch/core/types/party";

import type { HistoryEntry } from "../queries/get-history";
import type { BigDonor } from "./biggest-donors";
import type { CountryPartyDonorStats } from "./party-donor-stats";
import type { PartyYearStatsByYear } from "./party-year-stats";
import type { CountryPeriodDonorStats } from "./period-donor-stats";
import type { CountryYearDonationStats } from "./year-donation-stats";

type DefaultExport<T> = { default: T };

interface CountryLoaders {
  partySums: (
    country: TrackedCountry,
  ) => Promise<DefaultExport<PartyYearStatsByYear>>;
  partyDonorStats: (
    country: TrackedCountry,
  ) => Promise<DefaultExport<CountryPartyDonorStats>>;
  mostRecent: (
    country: TrackedCountry,
  ) => Promise<DefaultExport<HistoryEntry[]>>;
  biggestDonors: (
    country: TrackedCountry,
  ) => Promise<DefaultExport<BigDonor[]>>;
  wikiDonors: (country: TrackedCountry) => Promise<DefaultExport<BigDonor[]>>;
  countryConfig: (
    country: TrackedCountry,
  ) => Promise<DefaultExport<CountryConfig>>;
  parties: (country: TrackedCountry) => Promise<DefaultExport<Party[]>>;
  biggestDonations: (
    country: TrackedCountry,
  ) => Promise<DefaultExport<Donation[]>>;
  yearDonationStats: (
    country: TrackedCountry,
  ) => Promise<DefaultExport<CountryYearDonationStats>>;
  periodDonorStats: (
    country: TrackedCountry,
  ) => Promise<DefaultExport<CountryPeriodDonorStats>>;
}

// Note: anything that's imported here will be bundled in the server bundle
const loaders: CountryLoaders = {
  partySums: (country: TrackedCountry) =>
    import(`@donationwatch/data/countries/${country}/party-sums`),
  partyDonorStats: (country: TrackedCountry) =>
    import(`@donationwatch/data/countries/${country}/party-donor-stats`),
  mostRecent: (country: TrackedCountry) =>
    import(`@donationwatch/data/countries/${country}/most-recent`),
  biggestDonors: (country: TrackedCountry) =>
    import(`@donationwatch/data/countries/${country}/biggest-donors`),
  wikiDonors: (country: TrackedCountry) =>
    import(`@donationwatch/data/countries/${country}/wiki-donors`),
  countryConfig: (country: TrackedCountry) =>
    import(`@donationwatch/data/countries/${country}/country-config`),
  parties: (country: TrackedCountry) =>
    import(`@donationwatch/data/countries/${country}/parties`),
  biggestDonations: (country: TrackedCountry) =>
    import(`@donationwatch/data/countries/${country}/biggest-donations`),
  yearDonationStats: (country: TrackedCountry) =>
    import(`@donationwatch/data/countries/${country}/year-donation-stats`),
  periodDonorStats: (country: TrackedCountry) =>
    import(`@donationwatch/data/countries/${country}/period-donor-stats`),
};

export const loadCountryData = async <KIND extends keyof CountryLoaders>(
  country: TrackedCountry,
  kind: KIND,
): Promise<Awaited<ReturnType<CountryLoaders[KIND]>>["default"]> => {
  return await loaders[kind](country).then((module) => module.default);
};
