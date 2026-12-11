import type { Donation, ReceiverId } from "@donationwatch/core/types/donation";
import type { PartyYearStats } from "@donationwatch/core/types/party-stats";

import { DonationField } from "@donationwatch/core/types/donation";
import { PartyStatField } from "@donationwatch/core/types/party-stats";
import { donationYear } from "@donationwatch/core/utils/date";

import type { PartyYearStatsByYear } from "../loader/party-year-stats";

// The per-year totals of a party timeline: `getSinglePartyYearAmounts` over
// the precomputed party year sums on the server, `sumPartyDonationsByYear`
// over the loaded donations on the client.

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

/** A party's donation total per year, from the precomputed party year sums. */
export const getSinglePartyYearAmounts = (
  partyYearSums: PartyYearStatsByYear,
  partyId: ReceiverId,
): Record<string, number> =>
  Object.fromEntries(
    Object.entries(getSinglePartyYearsSums(partyYearSums, partyId)).map(
      ([year, stats]) => [year, stats[PartyStatField.Sum]],
    ),
  );

/**
 * A party's donation total per year, from loaded donations: the client
 * counterpart of `getSinglePartyYearAmounts`. Years without donations are
 * left out.
 */
export const sumPartyDonationsByYear = (
  donations: readonly Donation[],
  partyId: ReceiverId,
): Record<string, number> => {
  const result: Record<string, number> = {};
  for (const donation of donations) {
    if (donation[DonationField.Receiver] !== partyId) continue;
    const year = donationYear(donation);
    result[year] = (result[year] ?? 0) + donation[DonationField.Amount];
  }
  return result;
};
