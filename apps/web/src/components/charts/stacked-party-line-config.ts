import type { ReceiverId } from "@donationwatch/core/types/donation";
import type { PartyYearStats } from "@donationwatch/core/types/party-stats";
import type { PartyYearStatsByYear } from "@donationwatch/data/loader/party-year-stats";

import { PartyStatField } from "@donationwatch/core/types/party-stats";

export interface StackedPartiesConfig {
  sum: number;
  sums: [ReceiverId, number][];
}

export const partyYearsSumsToStackedConfig = (
  years: string[],
  partyYearsSums: PartyYearStatsByYear,
): StackedPartiesConfig => {
  const sums: Record<ReceiverId, number> = {};
  let sum = 0;

  const yearsSet = new Set(years);

  Object.entries(partyYearsSums).forEach(([year, yearSums]) => {
    if (!yearsSet.has(year)) return;

    (Object.entries(yearSums) as [ReceiverId, PartyYearStats][]).forEach(
      ([party, partySum]) => {
        sums[party] ??= 0;
        sum += partySum[PartyStatField.Sum];
        sums[party] += partySum[PartyStatField.Sum];
      },
    );
  });

  const sortedSums = (Object.entries(sums) as [ReceiverId, number][])
    .filter(([, data]) => data > 0)
    .toSorted(([, dataA], [, dataB]) => dataB - dataA);

  return {
    sum,
    sums: sortedSums,
  };
};
