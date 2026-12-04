import type { PartyYearStatsByYear } from "@donationwatch/data/loader/party-year-stats";

import { PartyStatField } from "@donationwatch/core/types/party-stats";

export interface DonationStackedYearsData {
  years: string[];
  yearSums: { year: string; sum: number }[];
}

export const donationStackedYearsPartySumsData = (
  partyYearsSums: PartyYearStatsByYear,
): DonationStackedYearsData => {
  const years = Object.keys(partyYearsSums);

  return {
    years,
    yearSums: years.map((year) => ({
      year,
      sum: Object.values(partyYearsSums[year])
        .map((p) => p[PartyStatField.Sum])
        .reduce((a, b) => a + b, 0),
    })),
  };
};
