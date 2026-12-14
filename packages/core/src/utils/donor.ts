import type { Donation, ReceiverId } from "../types/donation";

import { DonationField } from "../types/donation";
import {
  ANONYMIZED_DONOR_KEYWORD,
  DONOR_TO_PARTY_BY_YEAR,
  REDACTED_DONOR_KEYWORD,
} from "./config";
import { donationYear } from "./date";

export type DonorTranslator = (
  key: "anonymizedDonor" | "redactedDonor" | "donorToPartyByYear",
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
    return t("donorToPartyByYear", {
      year,
    });
  }
  return donor;
};

export const isRedactedDonor = (donor: string) => {
  return donor[0] === REDACTED_DONOR_KEYWORD;
};

export const isDonorToPartyByYear = (donor: string) => {
  return donor[0] === DONOR_TO_PARTY_BY_YEAR;
};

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
