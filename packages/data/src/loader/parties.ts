import "server-only";
import type { TrackedCountry } from "@donationwatch/core/types/country";
import type { Party } from "@donationwatch/core/types/party";

import { loadCountryData } from "./country-data-loaders";

export const getParties = async (country: TrackedCountry): Promise<Party[]> => {
  return loadCountryData(country, "parties");
};
