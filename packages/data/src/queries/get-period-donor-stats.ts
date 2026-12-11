import type { Donation, ReceiverId } from "@donationwatch/core/types/donation";

import { DonationField } from "@donationwatch/core/types/donation";
import { donationYear } from "@donationwatch/core/utils/date";
import { serializeYears } from "@donationwatch/core/utils/serializers";

import type { DonorSum } from "./get-party-donor-stats";

const TOP_DONORS_PER_PERIOD = 3;

/** Donor totals of one period (a single year or a legislative period). */
export interface PeriodDonorStats {
  // Distinct donor names
  donorCount: number;
  topDonors: DonorSum[];
}

// [serializeYears(period)]: PeriodDonorStats, e.g. "2025" and "2021-2025"
export type CountryPeriodDonorStats = Record<string, PeriodDonorStats>;

/**
 * Donor stats for every single year and every legislative period, over the
 * same donations as the party year sums (party-sums.ts): only the country's
 * years and known parties count.
 *
 * Other year ranges have no entry: a ranking over a range cannot be derived
 * from per-year rankings, so only these periods (the indexed ones, see
 * `isCanonicalYearRange`) are precomputed.
 */
export const computePeriodDonorStats = (
  donations: Donation[],
  {
    years,
    legislativeYears = [],
    parties,
  }: {
    years: readonly string[];
    legislativeYears?: readonly (readonly string[])[];
    parties: Set<ReceiverId>;
  },
): CountryPeriodDonorStats => {
  const yearsSet = new Set(years);
  // [year]: donor name → sum
  const donorSumsByYear = new Map<string, Map<string, number>>();

  for (const donation of donations) {
    const year = donationYear(donation);
    if (!yearsSet.has(year)) continue;
    if (!parties.has(donation[DonationField.Receiver])) continue;

    let donorSums = donorSumsByYear.get(year);
    if (!donorSums) {
      donorSums = new Map();
      donorSumsByYear.set(year, donorSums);
    }
    const donor = donation[DonationField.DonorName];
    donorSums.set(
      donor,
      (donorSums.get(donor) ?? 0) + donation[DonationField.Amount],
    );
  }

  const result: CountryPeriodDonorStats = {};
  const periods = [...years.map((year) => [year]), ...legislativeYears];

  for (const period of periods) {
    const key = serializeYears([...period]);
    if (result[key]) continue;

    const donorSums = new Map<string, number>();
    for (const year of period) {
      for (const [donor, sum] of donorSumsByYear.get(year) ?? []) {
        donorSums.set(donor, (donorSums.get(donor) ?? 0) + sum);
      }
    }
    if (donorSums.size === 0) continue;

    result[key] = {
      donorCount: donorSums.size,
      topDonors: [...donorSums]
        .map(([name, sum]) => ({ name, sum }))
        .toSorted((a, b) => b.sum - a.sum)
        .slice(0, TOP_DONORS_PER_PERIOD),
    };
  }

  return result;
};

/** The stats of `years`, if that exact period is precomputed. */
export const getPeriodDonorStats = (
  stats: CountryPeriodDonorStats,
  years: string[],
): PeriodDonorStats | undefined => stats[serializeYears(years)];
