import "server-only";
import type { TrackedCountry } from "@donationwatch/core/types/country";

import type { CountryPartyDonorStats } from "../queries/get-party-donor-stats";

import { loadCountryData } from "./country-data-loaders";

export type {
  CountryPartyDonorStats,
  PartyDonorStats,
} from "../queries/get-party-donor-stats";

export const getPartyDonorStats = (
  country: TrackedCountry,
): Promise<CountryPartyDonorStats> =>
  loadCountryData(country, "partyDonorStats");
