import type { IsoDate } from "@donationwatch/core/types/brand";
import type { TrackedCountry } from "@donationwatch/core/types/country";

import { toIsoDate } from "@donationwatch/core/utils/date";
import { getBuild } from "@donationwatch/data/loader/build";

/** ISO date of the country's last data update, as credit lines cite it. */
export const dataDateFor = (country: TrackedCountry): IsoDate =>
  toIsoDate(getBuild(country).t);
