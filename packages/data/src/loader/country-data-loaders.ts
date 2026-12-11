import "server-only";
import type { TrackedCountry } from "@donationwatch/core/types/country";
import type { CountryConfig } from "@donationwatch/core/types/country-config";
import type { Donation } from "@donationwatch/core/types/donation";
import type { Party } from "@donationwatch/core/types/party";

import type { HistoryEntry } from "../queries/get-history";
import type { BigDonor } from "./biggest-donors";
import type { CountryPartyDonorStats } from "./party-donor-stats";
import type { PartyYearStatsByYear } from "./party-year-stats";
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
}

// Note: anything that's imported here will be bundled in the server bundle
const loaders: CountryLoaders = {
  partySums: (country: TrackedCountry) =>
    import(`../countries/${country}/party-sums.ts`),
  partyDonorStats: (country: TrackedCountry) =>
    import(`../countries/${country}/party-donor-stats.ts`),
  mostRecent: (country: TrackedCountry) =>
    import(`../countries/${country}/most-recent.ts`),
  biggestDonors: (country: TrackedCountry) =>
    import(`../countries/${country}/biggest-donors.ts`),
  wikiDonors: (country: TrackedCountry) =>
    import(`../countries/${country}/wiki-donors.ts`),
  countryConfig: (country: TrackedCountry) =>
    import(`../countries/${country}/country-config.ts`),
  parties: (country: TrackedCountry) =>
    import(`../countries/${country}/parties.ts`),
  biggestDonations: (country: TrackedCountry) =>
    import(`../countries/${country}/biggest-donations.ts`),
  yearDonationStats: (country: TrackedCountry) =>
    import(`../countries/${country}/year-donation-stats.ts`),
};

export const loadCountryData = async <KIND extends keyof CountryLoaders>(
  country: TrackedCountry,
  kind: KIND,
): Promise<Awaited<ReturnType<CountryLoaders[KIND]>>["default"]> => {
  return await loaders[kind](country).then((module) => module.default);
};
