import type { Donation, ReceiverId } from "@donationwatch/core/types/donation";
import type { DonorInterestMap } from "@donationwatch/core/types/interests";
import type { Party } from "@donationwatch/core/types/party";

import { DonationField } from "@donationwatch/core/types/donation";
import { PartyField } from "@donationwatch/core/types/party";
import { donationYear } from "@donationwatch/core/utils/date";
import { isPooledDonor } from "@donationwatch/core/utils/donor";
import { serializeYears } from "@donationwatch/core/utils/serializers";

import type { DonorSum } from "./get-party-donor-stats";
import type { OriginCountry, OriginStats } from "./origin-stats";
import type { YearsDonorsStats } from "./years-donors-stats";

import { getPartiesByYears } from "./get-parties-by-years";
import { computeOriginStats } from "./origin-stats";
import { computeYearsDonorsStats } from "./years-donors-stats";

const TOP_DONORS_PER_PERIOD = 3;

/** Donor totals of one period (a single year or a legislative period). */
export interface PeriodDonorStats {
  // Distinct donor names
  donorCount: number;
  topDonors: DonorSum[];
  /** The years donors page stats for the server render, see `computeYearsDonorsStats`. */
  yearsDonors?: YearsDonorsStats;
  /** The origin page stats for the server render, see `computeOriginStats`. */
  origin?: OriginStats;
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
 *
 * With `pageStats`, each period also gets the page stats of the years donors
 * page and, with `pageStats.originCountry`, of the origin page. They are
 * computed like the pages do: over every donation of the period's years and
 * the parties `getPartiesByYears` returns for it.
 */
export const computePeriodDonorStats = (
  donations: Donation[],
  {
    years,
    legislativeYears = [],
    parties,
    pageStats,
  }: {
    years: readonly string[];
    legislativeYears?: readonly (readonly string[])[];
    parties: Set<ReceiverId>;
    pageStats?: {
      partyList: readonly Party[];
      // Name-keyed; set only for countries with donor interests
      donorInterests?: DonorInterestMap;
      // Set only for countries with the origin pages
      originCountry?: OriginCountry;
    };
  },
): CountryPeriodDonorStats => {
  const yearsSet = new Set(years);
  // [year]: donor name → sum
  const donorSumsByYear = new Map<string, Map<string, number>>();
  // Only needed for the page stats, which cover every receiver
  const donationsByYear = pageStats
    ? Map.groupBy(
        donations.filter((donation) => yearsSet.has(donationYear(donation))),
        donationYear,
      )
    : new Map<string, Donation[]>();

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

  const computePageStats = (
    period: readonly string[],
    { partyList, donorInterests, originCountry }: NonNullable<typeof pageStats>,
  ): Pick<PeriodDonorStats, "yearsDonors" | "origin"> => {
    // The year donation files the pages load hold every receiver
    const periodDonations = period.flatMap(
      (year) => donationsByYear.get(year) ?? [],
    );
    const periodParties = getPartiesByYears([...period], [...partyList]);

    return {
      yearsDonors: computeYearsDonorsStats(periodDonations, {
        years: period,
        parties: new Set(periodParties.map((party) => party[PartyField.Id])),
        donorInterests,
      }),
      ...(originCountry
        ? {
            origin: computeOriginStats(
              originCountry,
              periodDonations,
              periodParties,
              [...period],
            ),
          }
        : {}),
    };
  };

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
        .filter(([name]) => !isPooledDonor(name))
        .map(([name, sum]) => ({ name, sum }))
        .toSorted((a, b) => b.sum - a.sum)
        .slice(0, TOP_DONORS_PER_PERIOD),
      ...(pageStats ? computePageStats(period, pageStats) : {}),
    };
  }

  return result;
};

/** The stats of `years`, if that exact period is precomputed. */
export const getPeriodDonorStats = (
  stats: CountryPeriodDonorStats,
  years: string[],
): PeriodDonorStats | undefined => stats[serializeYears(years)];
