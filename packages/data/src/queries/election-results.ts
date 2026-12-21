import "server-only";
import type { CountryElectionResults } from "@donationwatch/core/types/election-results";

import { TrackedCountry } from "@donationwatch/core/types/country";

const COUNTRY_ELECTION_RESULTS_LOADERS: Partial<
  Record<TrackedCountry, () => Promise<{ default: CountryElectionResults }>>
> = {
  [TrackedCountry.germany]: () =>
    import("@donationwatch/data/countries/germany/election-results"),
  [TrackedCountry.unitedkingdom]: () =>
    import("@donationwatch/data/countries/unitedkingdom/election-results"),
};

/**
 * Dynamically loads official election results for a country on the server,
 * or returns undefined when the country has no election results registered.
 */
export const getCountryElectionResults = async (
  countryId: TrackedCountry,
): Promise<CountryElectionResults | undefined> => {
  const loader = COUNTRY_ELECTION_RESULTS_LOADERS[countryId];
  if (!loader) {
    return undefined;
  }
  const mod = await loader();
  return mod.default;
};
