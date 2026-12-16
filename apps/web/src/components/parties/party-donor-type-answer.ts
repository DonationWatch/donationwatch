import type {
  DonorSum,
  PartyDonorStats,
} from "@donationwatch/data/queries/get-party-donor-stats";

import { DonorType } from "@donationwatch/core/types/donor";

export interface PartyDonorTypeAnswer {
  donorType: DonorType;
  firstYear: string;
  sum: number;
  // Share of all the party's reported donations (0–1)
  share: number;
  latestFullYear?: {
    year: string;
    sum: number;
    // Share of the party's reported donations in that year (0–1)
    share: number;
    // Absent when the donor has no name to show (anonymized or empty)
    topDonor?: DonorSum;
  };
}

/**
 * Picks the facts for the answer sentence on the party donors page: the
 * party's largest donor type (never the catch-all "Other"), its all-time
 * share, and its share in the latest full calendar year before
 * `currentYear`.
 */
export function selectPartyDonorTypeAnswer(
  stats: PartyDonorStats,
  currentYear: string,
): PartyDonorTypeAnswer | null {
  let top: [DonorType, number] | undefined;
  for (const [key, typeStats] of Object.entries(stats.donorTypes)) {
    const donorType = Number(key) as DonorType;
    if (donorType === DonorType.Other || !typeStats) continue;
    if (!top || typeStats.sum > top[1]) top = [donorType, typeStats.sum];
  }
  if (!top || stats.sum <= 0) return null;

  const [donorType, sum] = top;
  const firstYear = stats.firstDonationDate.slice(0, 4);

  return {
    donorType,
    firstYear,
    sum,
    share: sum / stats.sum,
    ...latestFullYearOf(stats, donorType, firstYear, currentYear),
  };
}

const latestFullYearOf = (
  stats: PartyDonorStats,
  donorType: DonorType,
  firstYear: string,
  currentYear: string,
): Pick<PartyDonorTypeAnswer, "latestFullYear"> => {
  const year = Object.keys(stats.donorTypesByYear)
    .filter((y) => y < currentYear)
    .toSorted()
    .at(-1);
  if (year === undefined || year === firstYear) return {};

  const yearTypes = stats.donorTypesByYear[year] ?? {};
  const typeStats = yearTypes[donorType];
  if (!typeStats || typeStats.sum <= 0) return {};

  let yearSum = 0;
  for (const s of Object.values(yearTypes)) yearSum += s?.sum ?? 0;

  const topDonor =
    donorType !== DonorType.AnonymizedDonor && typeStats.topDonor?.name
      ? typeStats.topDonor
      : undefined;

  return {
    latestFullYear: {
      year,
      sum: typeStats.sum,
      share: typeStats.sum / yearSum,
      ...(topDonor ? { topDonor } : {}),
    },
  };
};
