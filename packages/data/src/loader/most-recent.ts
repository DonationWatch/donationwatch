import type { TrackedCountry } from "@donationwatch/core/types/country";

import type { HistoryEntry } from "../queries/get-history";

import { loadCountryData } from "./country-data-loaders";

export const getMostRecent = async (
  country: TrackedCountry,
): Promise<HistoryEntry[]> => loadCountryData(country, "mostRecent");
