import type { Donation, ReceiverId } from "@donationwatch/core/types/donation";

import { DonationField } from "@donationwatch/core/types/donation";
import { donationYear } from "@donationwatch/core/utils/date";
import { isPooledDonor } from "@donationwatch/core/utils/donor";
import { sumDonationAmounts } from "@donationwatch/core/utils/math";

const TOP_DONORS_TO_SHOW = 5;

export interface DonorAmount {
  donor: string;
  amount: number;
}

export interface DonorCountSum {
  donor: string;
  count: number;
  sum: number;
}

/** The number of donors who gave to exactly `parties` parties. */
export interface PartyCountBucket {
  parties: number;
  donors: number;
}

/** The donor facts of the years donors page lead and histogram texts. */
export interface YearsDonorHighlights {
  // Distinct donor names
  donorCount: number;
  topDonors: DonorAmount[];
  // Largest total of one donor to one party
  biggestDonor?: DonorAmount;
  // Most donations of one donor to one party
  mostDonations?: DonorCountSum;
  // Donor who gave to the most parties
  mostUniqueParties?: DonorCountSum;
  // Donors by the number of parties they gave to, ascending
  partyCountBuckets: PartyCountBucket[];
}

/**
 * Summarizes the donors of `years` and `parties`. The pipeline precomputes it
 * per period, so the server renders the same text the client derives from the
 * loaded donations.
 */
export const summarizeYearsDonors = (
  donations: readonly Donation[],
  years: readonly string[],
  parties: ReadonlySet<ReceiverId>,
): YearsDonorHighlights => {
  const yearsSet = new Set<string>(years);
  const donorDonations = Map.groupBy(
    donations.filter(
      (donation) =>
        yearsSet.has(donationYear(donation)) &&
        parties.has(donation[DonationField.Receiver]),
    ),
    (donation) => donation[DonationField.DonorName],
  );

  const topDonors = [...donorDonations]
    .filter(([donor]) => !isPooledDonor(donor))
    .map(([donor, list]) => ({ donor, amount: sumDonationAmounts(list) }))
    .toSorted((a, b) => b.amount - a.amount)
    .slice(0, TOP_DONORS_TO_SHOW);

  const biggestDonor: DonorAmount = { donor: "", amount: 0 };
  const mostDonations: DonorCountSum = { donor: "", count: 0, sum: 0 };
  const mostUniqueParties: DonorCountSum = { donor: "", count: 0, sum: 0 };
  const donorsByPartyCount = new Map<number, number>();

  for (const [donor, list] of donorDonations) {
    const byParty = Map.groupBy(
      list,
      (donation) => donation[DonationField.Receiver],
    );
    const partyCount = byParty.size;
    const donorSum = sumDonationAmounts(list);
    donorsByPartyCount.set(
      partyCount,
      (donorsByPartyCount.get(partyCount) ?? 0) + 1,
    );
    if (isPooledDonor(donor)) continue;

    if (
      mostUniqueParties.count < partyCount ||
      (mostUniqueParties.count === partyCount &&
        mostUniqueParties.sum < donorSum)
    ) {
      mostUniqueParties.donor = donor;
      mostUniqueParties.count = partyCount;
      mostUniqueParties.sum = donorSum;
    }

    for (const partyDonations of byParty.values()) {
      const sum = sumDonationAmounts(partyDonations);

      if (biggestDonor.amount < sum) {
        biggestDonor.donor = donor;
        biggestDonor.amount = sum;
      }
      if (mostDonations.count < partyDonations.length) {
        mostDonations.donor = donor;
        mostDonations.count = partyDonations.length;
        mostDonations.sum = sum;
      }
    }
  }

  return {
    donorCount: donorDonations.size,
    topDonors,
    ...(biggestDonor.amount > 0 ? { biggestDonor } : {}),
    ...(mostDonations.sum > 0 ? { mostDonations } : {}),
    ...(mostUniqueParties.count > 1 ? { mostUniqueParties } : {}),
    partyCountBuckets: [...donorsByPartyCount]
      .map(([parties, donors]) => ({ parties, donors }))
      .toSorted((a, b) => a.parties - b.parties),
  };
};
