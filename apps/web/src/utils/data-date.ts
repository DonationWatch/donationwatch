import type { TrackedCountry } from "@donationwatch/core/types/country";

import { getBuild } from "@donationwatch/data/loader/build";

/** ISO date of the country's last data update, as credit lines cite it. */
export const dataDateFor = (country: TrackedCountry): string =>
  new Date(getBuild(country).t).toISOString().slice(0, 10);
