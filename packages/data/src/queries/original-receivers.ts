import type { Donation } from "@donationwatch/core/types/donation";

import { DonationField } from "@donationwatch/core/types/donation";
import { sumBy } from "@donationwatch/core/utils/math";

const TOP_ORIGINAL_RECEIVERS_TO_SHOW = 5;

/** A committee that passed donations on to the party. */
export interface OriginalReceiverSum {
  name: string;
  sum: number;
  count: number;
  /** Share of all donations of the party (0 to 1). */
  pctOfParty: number;
}

export interface OriginalReceiversSummary {
  /** Sum of the donations that came through a committee. */
  sum: number;
  committeeCount: number;
  /** The largest committees, largest first. */
  top: Omit<OriginalReceiverSum, "count">[];
}

/** Every committee that passed on donations of the party, largest first. */
export const computeOriginalReceivers = (
  partyDonations: Donation[],
): OriginalReceiverSum[] => {
  let partySum = 0;
  const committees = new Map<string, { sum: number; count: number }>();

  for (const donation of partyDonations) {
    const amount = donation[DonationField.Amount];
    partySum += amount;

    const name = donation[DonationField.OriginalReceiver]?.trim();
    if (!name) continue;

    const entry = committees.get(name) ?? { sum: 0, count: 0 };
    entry.sum += amount;
    entry.count += 1;
    committees.set(name, entry);
  }

  return [...committees]
    .map(([name, { sum, count }]) => ({
      name,
      sum,
      count,
      pctOfParty: partySum > 0 ? sum / partySum : 0,
    }))
    .toSorted((a, b) => b.sum - a.sum);
};

/** The committee text of the party donors page; undefined when no donation came through a committee. */
export const summarizeOriginalReceivers = (
  partyDonations: Donation[],
): OriginalReceiversSummary | undefined => {
  const committees = computeOriginalReceivers(partyDonations);
  const sum = sumBy(committees, (committee) => committee.sum);
  if (committees.length === 0 || sum <= 0) return undefined;

  return {
    sum,
    committeeCount: committees.length,
    top: committees
      .slice(0, TOP_ORIGINAL_RECEIVERS_TO_SHOW)
      .map(({ name, sum, pctOfParty }) => ({ name, sum, pctOfParty })),
  };
};
