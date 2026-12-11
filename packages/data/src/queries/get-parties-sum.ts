import type { CountryConfig } from "@donationwatch/core/types/country-config";
import type { ReceiverId } from "@donationwatch/core/types/donation";
import type { Party } from "@donationwatch/core/types/party";
import type { PartyYearStats } from "@donationwatch/core/types/party-stats";

import { PartyField } from "@donationwatch/core/types/party";
import { PartyStatField } from "@donationwatch/core/types/party-stats";
import { numbersSum } from "@donationwatch/core/utils/math";

import type { PartyYearStatsByYear } from "../loader/party-year-stats";

export const getPartiesSum = (
  country: CountryConfig,
  partyYearSums: PartyYearStatsByYear,
  parties: Party[],
  years: string[],
): {
  count: number;
  sums: PartySum[];
  sum: number;
  sumNumbers: number[];
} => {
  const sums: Record<ReceiverId, { sum: number; count: number }> =
    Object.fromEntries(
      parties.map((party) => [party[PartyField.Id], { sum: 0, count: 0 }]),
    );
  const sum: number[] = [];
  const yearsSet = new Set(years);
  const partiesSet = new Set(parties.map((p) => p[PartyField.Id]));

  let donationsCount = 0;

  Object.entries(partyYearSums).forEach(([year, partySums]) => {
    if (!yearsSet.has(year)) return;

    (Object.entries(partySums) as [ReceiverId, PartyYearStats][]).forEach(
      ([party, stats]) => {
        if (!partiesSet.has(party)) return;

        donationsCount += stats[PartyStatField.Count];
        sum.push(stats[PartyStatField.Sum]);
        sums[party].sum += stats[PartyStatField.Sum];
        sums[party].count += stats[PartyStatField.Count];
      },
    );
  });

  const sortedSums = (Object.entries(sums) as PartySum[]).toSorted(
    ([, dataA], [, dataB]) => dataB.sum - dataA.sum,
  );

  return {
    count: donationsCount,
    sums: sortedSums,
    sumNumbers: sum,
    sum: numbersSum(sum),
  };
};

export const getSinglePartyYearsSums = (
  partyYearSums: PartyYearStatsByYear,
  partyId: ReceiverId,
): Record<string, PartyYearStats> => {
  const result: Record<string, PartyYearStats> = {};
  for (const [year, partySums] of Object.entries(partyYearSums)) {
    if (partySums[partyId]) {
      result[year] = partySums[partyId];
    }
  }
  return result;
};

export type PartySum = [
  ReceiverId,
  {
    sum: number;
    count: number;
  },
];
