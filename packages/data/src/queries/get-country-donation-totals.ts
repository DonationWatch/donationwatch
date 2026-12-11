import type { PartyYearStatsByYear } from "@donationwatch/core/types/party-stats";

import { PartyStatField } from "@donationwatch/core/types/party-stats";

export interface CountryDonationTotals {
  sum: number;
  count: number;
  /** Earliest year with a donation, or undefined when there is none. */
  firstYear?: string;
}

/** Totals of every disclosed donation a country's data holds, over all years. */
export const getCountryDonationTotals = (
  partySums: PartyYearStatsByYear,
): CountryDonationTotals => {
  let sum = 0;
  let count = 0;
  let firstYear: string | undefined;

  for (const [year, partyStats] of Object.entries(partySums)) {
    let yearSum = 0;
    for (const stats of Object.values(partyStats)) {
      yearSum += stats[PartyStatField.Sum];
      count += stats[PartyStatField.Count];
    }
    sum += yearSum;
    if (yearSum > 0 && (firstYear === undefined || year < firstYear)) {
      firstYear = year;
    }
  }

  return { sum, count, firstYear };
};
