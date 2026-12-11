import "server-only";
import type {
  DonorInterestAttribution,
  DonorInterestMap,
} from "@donationwatch/core/types/interests";

import { TrackedCountry } from "@donationwatch/core/types/country";

export type CategorizedDonorItem = [string, DonorInterestAttribution[]];

const COUNTRY_DONOR_INTEREST_LOADERS: Partial<
  Record<TrackedCountry, () => Promise<{ default: DonorInterestMap }>>
> = {
  [TrackedCountry.australia]: () =>
    import("@donationwatch/data/countries/australia/donor-interests"),
  [TrackedCountry.germany]: () =>
    import("@donationwatch/data/countries/germany/donor-interests"),
  [TrackedCountry.unitedkingdom]: () =>
    import("@donationwatch/data/countries/unitedkingdom/donor-interests"),
};

/**
 * Dynamically loads the donor-interest lookup map for a given country on the server,
 * or returns an empty map when the country has no donor-interest metadata registered.
 */
export const getCountryDonorInterests = async (
  countryId: TrackedCountry,
): Promise<DonorInterestMap> => {
  const loader = COUNTRY_DONOR_INTEREST_LOADERS[countryId as TrackedCountry];
  if (!loader) {
    return {};
  }
  const mod = await loader();
  return mod.default;
};

/**
 * Returns categorized policy interest attributions for donors in a country,
 * sorted alphabetically by donor name.
 */
export const getCountryCategorizedDonors = async (
  countryId: TrackedCountry,
): Promise<CategorizedDonorItem[]> => {
  const interests = await getCountryDonorInterests(countryId);
  return Object.entries(interests).sort(([a], [b]) => a.localeCompare(b));
};
