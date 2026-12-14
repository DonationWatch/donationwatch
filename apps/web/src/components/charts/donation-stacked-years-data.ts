import type { PartyYearStatsByYear } from "@donationwatch/data/loader/party-year-stats";

import { PartyStatField } from "@donationwatch/core/types/party-stats";
import { sumBy } from "@donationwatch/core/utils/math";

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
      sum: sumBy(
        Object.values(partyYearsSums[year]),
        (p) => p[PartyStatField.Sum],
      ),
    })),
  };
};
