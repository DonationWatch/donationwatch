import type { Donation, ReceiverId } from "../types/donation";

import { DonationField } from "../types/donation";
import {
  ANONYMIZED_DONOR_KEYWORD,
  DONOR_TO_PARTY_BY_YEAR,
  REDACTED_DONOR_KEYWORD,
} from "./config";
import { donationYear } from "./date";

export type DonorTranslator = (
  key:
    | "anonymizedDonor"
    | "redactedDonor"
    | "donorToPartyByYear"
    | "smallDonorsToPartyByYear",
  values?: { year?: string },
) => string;

export const getDonationDonorName = (d: Donation, t: DonorTranslator) => {
  const donor = d[DonationField.DonorName];
  return getDonorName(donor, t);
};

export const getDonorName = (donor: string, t: DonorTranslator) => {
  if (donor === ANONYMIZED_DONOR_KEYWORD) {
    return t("anonymizedDonor");
  } else if (isRedactedDonor(donor)) {
    return t("redactedDonor");
  } else if (isDonorToPartyByYear(donor)) {
    const [, year] = donor.split("_");
    return t(
      isSmallDonorsPool(donor)
        ? "smallDonorsToPartyByYear"
        : "donorToPartyByYear",
      { year },
    );
  }
  return donor;
};

export const isRedactedDonor = (donor: string) => {
  return donor[0] === REDACTED_DONOR_KEYWORD;
};

export const isDonorToPartyByYear = (donor: string) => {
  return donor[0] === DONOR_TO_PARTY_BY_YEAR;
};

const SMALL_DONORS_SUFFIX = "_small";

/**
 * Donor name that pools a party's small and anonymous donations of one year,
 * for countries that name their other donors.
 */
export const smallDonorsPool = (year: string, partyCode: string) =>
  `${DONOR_TO_PARTY_BY_YEAR}_${year}_${partyCode}${SMALL_DONORS_SUFFIX}`;

export const isSmallDonorsPool = (donor: string) =>
  isDonorToPartyByYear(donor) && donor.endsWith(SMALL_DONORS_SUFFIX);

/**
 * Whether the name pools many donors next to named ones. Donor rankings leave
 * it out, as its sum is not comparable to one donor's. Countries without any
 * named donors (`donorToPartyByYear`) are not affected.
 */
export const isPooledDonor = (donor: string) =>
  donor === ANONYMIZED_DONOR_KEYWORD || isSmallDonorsPool(donor);

export const isUnnamedDonor = (donor: string) => {
  return (
    donor === ANONYMIZED_DONOR_KEYWORD ||
    isRedactedDonor(donor) ||
    isDonorToPartyByYear(donor)
  );
};

export interface DonationTotals {
  count: number;
  sum: number;
}

export interface DonorDonationSummary extends DonationTotals {
  /** Totals per receiving party, in order of first donation. */
  byReceiver: Record<ReceiverId, DonationTotals>;
  /** Totals per donation year, in order of first donation. */
  byYear: Record<string, DonationTotals>;
}

/** Totals a donor's donations overall, per receiving party and per year. */
export const summarizeDonorDonations = (
  donations: readonly Donation[],
): DonorDonationSummary => {
  const summary: DonorDonationSummary = {
    count: 0,
    sum: 0,
    byReceiver: {},
    byYear: {},
  };
  const add = (totals: DonationTotals, amount: number) => {
    totals.count++;
    totals.sum += amount;
  };

  for (const donation of donations) {
    const amount = donation[DonationField.Amount];
    add(summary, amount);
    add(
      (summary.byReceiver[donation[DonationField.Receiver]] ??= {
        count: 0,
        sum: 0,
      }),
      amount,
    );
    add(
      (summary.byYear[donationYear(donation)] ??= { count: 0, sum: 0 }),
      amount,
    );
  }

  return summary;
};

/** Receiving party totals sorted by sum descending. */
export const sortedReceiverSums = (
  byReceiver: Record<ReceiverId, DonationTotals>,
): [ReceiverId, number][] =>
  (Object.entries(byReceiver) as [ReceiverId, DonationTotals][])
    .map(([partyId, totals]): [ReceiverId, number] => [partyId, totals.sum])
    .toSorted(([, a], [, b]) => b - a);
