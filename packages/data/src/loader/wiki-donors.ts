import "server-only";
import type { TrackedCountry } from "@donationwatch/core/types/country";

import type { BigDonor } from "./biggest-donors";

import { loadCountryData } from "./country-data-loaders";

export const getWikiDonors = async (
  country: TrackedCountry,
): Promise<BigDonor[]> => loadCountryData(country, "wikiDonors");
