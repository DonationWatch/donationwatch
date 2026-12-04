import "server-only";
import type { TrackedCountry } from "@donationwatch/core/types/country";
import type { PartyYearStatsByYear } from "@donationwatch/core/types/party-stats";

import { loadCountryData } from "./country-data-loaders";

export type { PartyYearStatsByYear };

export const getPartyYearStatsByYear = (
  country: TrackedCountry,
): Promise<PartyYearStatsByYear> => loadCountryData(country, "partySums");
