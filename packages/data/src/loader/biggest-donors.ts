import "server-only";
import type { TrackedCountry } from "@donationwatch/core/types/country";

import type { PartyYearStatsByYear } from "./party-year-stats";

import { loadCountryData } from "./country-data-loaders";

// [year]: { [party]: PartyYearStats }
export interface BigDonor {
  id: string;
  sum: number;
  name: string;
  partyYearSums: PartyYearStatsByYear;
}

export const getBiggestDonors = async (
  country: TrackedCountry,
): Promise<BigDonor[]> => loadCountryData(country, "biggestDonors");
