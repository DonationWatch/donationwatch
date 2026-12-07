import type { TrackedCountry } from "@donationwatch/core/types/country";
import type { Donation } from "@donationwatch/core/types/donation";

import { COUNTRY_CONFIG } from "@donationwatch/core/utils/country-config";
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";

import { parseJsonTsModule } from "./utils";

const DATA_DIR = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "data",
);

const loaded = new Map<TrackedCountry, Promise<Donation[]>>();

/**
 * Loads a country's generated donations (`data/<code>/donations.ts`) without
 * caching the parsed array. Prefer this in sequential batch jobs (like
 * `postprocess.ts`) so finished countries can be garbage collected.
 */
export const loadDonations = async (
  country: TrackedCountry,
): Promise<Donation[]> => {
  const file = path.join(
    DATA_DIR,
    COUNTRY_CONFIG[country].code.toLowerCase(),
    "donations.ts",
  );
  const source = await fs.readFile(file, "utf8");
  return parseJsonTsModule<Donation[]>(source);
};

/**
 * Loads a country's generated donations (`data/<code>/donations.ts`).
 *
 * The files are up to ~30 MB, so they are read and parsed directly rather than
 * imported, which would also transform and compile them. Repeated calls for a
 * country return the same array.
 */
export const getDonations = (country: TrackedCountry): Promise<Donation[]> => {
  let donations = loaded.get(country);
  if (!donations) {
    donations = loadDonations(country);
    loaded.set(country, donations);
  }
  return donations;
};
