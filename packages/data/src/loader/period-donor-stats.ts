import "server-only";
import type { TrackedCountry } from "@donationwatch/core/types/country";

import type { CountryPeriodDonorStats } from "../queries/get-period-donor-stats";

import { loadCountryData } from "./country-data-loaders";

export type { CountryPeriodDonorStats } from "../queries/get-period-donor-stats";

export const getCountryPeriodDonorStats = (
  country: TrackedCountry,
): Promise<CountryPeriodDonorStats> =>
  loadCountryData(country, "periodDonorStats");
