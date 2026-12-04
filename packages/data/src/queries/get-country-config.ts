import type { TrackedCountry } from "@donationwatch/core/types/country";
import type { CountryConfig } from "@donationwatch/core/types/country-config";

import { loadCountryData } from "../loader/country-data-loaders";

export const getCountryConfig = async (
  country: TrackedCountry,
): Promise<CountryConfig> => {
  return loadCountryData(country, "countryConfig");
};
