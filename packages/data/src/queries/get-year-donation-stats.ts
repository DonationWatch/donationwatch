import type { Donation, ReceiverId } from "@donationwatch/core/types/donation";

import { DonationField } from "@donationwatch/core/types/donation";
import { donationYear } from "@donationwatch/core/utils/date";

const BIGGEST_DONATIONS_PER_YEAR = 3;

/** One of the biggest donations of a year. */
export interface BiggestDonation {
  date: string;
  donor: string;
  amount: number;
  receiver: ReceiverId;
}

export interface YearDonationStats {
  biggestDonations: BiggestDonation[];
}

// [year]: YearDonationStats
export type CountryYearDonationStats = Record<string, YearDonationStats>;

/**
 * Per-year stats over the same donations as the party year sums (party-sums.ts):
 * only the country's years and known parties count.
 */
export const computeYearDonationStats = (
  donations: Donation[],
  { years, parties }: { years: readonly string[]; parties: Set<ReceiverId> },
): CountryYearDonationStats => {
  const yearsSet = new Set(years);
  const result: CountryYearDonationStats = {};

  for (const donation of donations) {
    const year = donationYear(donation);
    const receiver = donation[DonationField.Receiver];
    if (!yearsSet.has(year) || !parties.has(receiver)) continue;

    const biggest = (result[year] ??= { biggestDonations: [] })
      .biggestDonations;
    const amount = donation[DonationField.Amount];

    if (
      biggest.length === BIGGEST_DONATIONS_PER_YEAR &&
      amount <= biggest[biggest.length - 1].amount
    ) {
      continue;
    }

    biggest.push({
      date: donation[DonationField.Date],
      donor: donation[DonationField.DonorName],
      amount,
      receiver,
    });
    biggest.sort((a, b) => b.amount - a.amount);
    biggest.length = Math.min(biggest.length, BIGGEST_DONATIONS_PER_YEAR);
  }

  return result;
};

/** The biggest donations across `years`; exact because each year keeps its own top N. */
export const getBiggestDonationsInYears = (
  stats: CountryYearDonationStats,
  years: readonly string[],
  limit = BIGGEST_DONATIONS_PER_YEAR,
): BiggestDonation[] =>
  years
    .flatMap((year) => stats[year]?.biggestDonations ?? [])
    .toSorted((a, b) => b.amount - a.amount)
    .slice(0, limit);
