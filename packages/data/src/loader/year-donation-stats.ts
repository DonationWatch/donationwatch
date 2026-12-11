import "server-only";
import type { TrackedCountry } from "@donationwatch/core/types/country";

import type { CountryYearDonationStats } from "../queries/get-year-donation-stats";

import { loadCountryData } from "./country-data-loaders";

export type { CountryYearDonationStats } from "../queries/get-year-donation-stats";

export const getYearDonationStats = (
  country: TrackedCountry,
): Promise<CountryYearDonationStats> =>
  loadCountryData(country, "yearDonationStats");
