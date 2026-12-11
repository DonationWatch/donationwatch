import type { CountryConfig } from "@donationwatch/core/types/country-config";
import type { Donation, ReceiverId } from "@donationwatch/core/types/donation";
import type { Party } from "@donationwatch/core/types/party";
import type { PartyYearStats } from "@donationwatch/core/types/party-stats";

import { DonationField } from "@donationwatch/core/types/donation";
import { PartyField } from "@donationwatch/core/types/party";
import { PartyStatField } from "@donationwatch/core/types/party-stats";
import { numbersSum } from "@donationwatch/core/utils/math";

import type { PartyYearStatsByYear } from "../loader/party-year-stats";

// The per-party sums of the years overview: `getPartiesSum` over the
// precomputed party year sums on the server, `sumDonationsByParty` over the
// loaded donations on the client.

export type PartySum = [
  ReceiverId,
  {
    sum: number;
    count: number;
  },
];

/** The total and the per-party sums, biggest first, as `getPartiesSum` returns them. */
export interface PartySumsStats {
  sum: number;
  sums: PartySum[];
}

/**
 * The per-party sums of loaded donations, biggest first: the client
 * counterpart of `getPartiesSum`, which adds up the precomputed party year
 * sums. Parties without donations get zero.
 */
export const sumDonationsByParty = (
  donations: readonly Donation[],
  parties: readonly Party[],
): PartySumsStats => {
  const sums: Record<ReceiverId, { sum: number; count: number }> =
    Object.fromEntries(
      parties.map((party) => [party[PartyField.Id], { sum: 0, count: 0 }]),
    );
  let sum = 0;

  for (const donation of donations) {
    const stats = sums[donation[DonationField.Receiver]];
    if (!stats) continue;
    const amount = donation[DonationField.Amount];
    stats.sum += amount;
    stats.count += 1;
    sum += amount;
  }

  return {
    sum,
    sums: (Object.entries(sums) as PartySum[]).toSorted(
      ([, a], [, b]) => b.sum - a.sum,
    ),
  };
};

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
