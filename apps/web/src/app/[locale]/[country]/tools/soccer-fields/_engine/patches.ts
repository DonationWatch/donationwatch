import type { Donation, ReceiverId } from "@donationwatch/core/types/donation";

import {
  DonationField,
  DonationType,
} from "@donationwatch/core/types/donation";
import { DonorType } from "@donationwatch/core/types/donor";
import { isUnnamedDonor } from "@donationwatch/core/utils/donor";
import { numbersSum, sumBy } from "@donationwatch/core/utils/math";

/** Balls that lie together: one donation, or some of the small ones. */
export interface Patch {
  /** Index into `BallSet.parties`. */
  party: number;
  /** The party itself, also a small one. `null` for a bundle. */
  receiver: ReceiverId | null;
  balls: number;
  amount: number;
  /** `null` for a bundle, or where the source names no donor. */
  donor: string | null;
  /** All donations of the party that are too small for a ball of their own. */
  bundle?: { count: number; sum: number };
}

export interface BallParty {
  /** `null` stands for all smaller parties together. */
  id: ReceiverId | null;
  sum: number;
  balls: number;
}

export interface DonorSum {
  party: number;
  receiver: ReceiverId;
  sum: number;
}

export interface BallSet {
  /** By party, and the biggest donation of each party first. */
  patches: Patch[];
  /** Biggest first. */
  parties: BallParty[];
  ballValue: number;
  balls: number;
  sum: number;
  donationCount: number;
  /** Donations that are too small for a ball of their own. */
  bundledCount: number;
  /** So many of the biggest donations make up half of the money. */
  halfCount: number;
  /** What a donor gave to each party, biggest first. */
  donorSums: (donor: string) => DonorSum[];
}

const MAX_PARTIES = 11;
/** A party below this share of the money joins the "other parties". */
const MIN_PARTY_SHARE = 0.004;
/** The small donations of a party make about this many patches or fewer. */
const BUNDLE_PATCHES = 300;
const MIN_BUNDLE_BALLS = 6;

const isStateFunding = (donation: Donation) =>
  donation[DonationField.DonationType] === DonationType.PublicFunds ||
  donation[DonationField.DonorType] === DonorType.PublicFund;

const amountOf = (donation: Donation) => donation[DonationField.Amount];

const rankParties = (donations: readonly Donation[], sum: number) => {
  const sums = new Map<ReceiverId, number>();
  for (const donation of donations) {
    const party = donation[DonationField.Receiver];
    sums.set(party, (sums.get(party) ?? 0) + amountOf(donation));
  }
  const ranked = [...sums].toSorted(([, a], [, b]) => b - a);
  const own = ranked
    .slice(0, MAX_PARTIES)
    .filter(([, partySum]) => partySum >= sum * MIN_PARTY_SHARE);
  // a single small party needs no collective name
  const listed = ranked.length === own.length + 1 ? ranked : own;
  const parties: { id: ReceiverId | null; sum: number }[] = listed.map(
    ([id, partySum]) => ({ id, sum: partySum }),
  );
  const rest = ranked.slice(listed.length);
  if (rest.length > 0) {
    parties.push({ id: null, sum: numbersSum(rest.map(([, value]) => value)) });
  }
  const indexes = new Map(listed.map(([id], index) => [id, index]));
  return {
    parties,
    partyOf: (donation: Donation) =>
      indexes.get(donation[DonationField.Receiver]) ?? listed.length,
  };
};

const groupByDonor = (donations: readonly Donation[]) => {
  const donors = new Map<string, Donation[]>();
  for (const donation of donations) {
    const name = donation[DonationField.DonorName];
    if (isUnnamedDonor(name)) continue;
    const list = donors.get(name);
    if (list) list.push(donation);
    else donors.set(name, [donation]);
  }
  return donors;
};

/** Splits the balls of many small donations into several patches. */
const splitBundle = (
  party: number,
  balls: number,
  small: readonly Donation[],
): Patch[] => {
  if (balls === 0) return [];
  const sum = sumBy(small, amountOf);
  const size = Math.max(MIN_BUNDLE_BALLS, Math.ceil(balls / BUNDLE_PATCHES));
  const count = Math.max(1, Math.round(balls / size));
  return Array.from({ length: count }, (_, i): Patch => {
    const start = Math.round((i / count) * balls);
    const own = Math.round(((i + 1) / count) * balls) - start;
    return {
      party,
      receiver: null,
      balls: own,
      amount: (sum / balls) * own,
      donor: null,
      bundle: { count: small.length, sum },
    };
  });
};

const countHalf = (donations: readonly Donation[], sum: number): number => {
  const amounts = donations.map(amountOf).toSorted((a, b) => b - a);
  let money = 0;
  let count = 0;
  while (count < amounts.length && money < sum / 2) money += amounts[count++];
  return count;
};

/**
 * Cuts donations into balls that all hold `ballValue`. Rounding never adds up:
 * each party has as many balls as its whole sum fills.
 */
export const buildPatches = (
  allDonations: readonly Donation[],
  ballValue: number,
): BallSet => {
  const donations = allDonations.filter(
    (donation) => amountOf(donation) > 0 && !isStateFunding(donation),
  );
  const sum = sumBy(donations, amountOf);
  const { parties, partyOf } = rankParties(donations, sum);
  const own = parties.map((): Donation[] => []);
  const small = parties.map((): Donation[] => []);
  for (const donation of donations) {
    const list = amountOf(donation) >= ballValue ? own : small;
    list[partyOf(donation)].push(donation);
  }

  const patches: Patch[] = [];
  const partyBalls = parties.map((party, index) => {
    const total = Math.max(1, Math.round(party.sum / ballValue));
    let money = 0;
    let used = 0;
    const biggestFirst = own[index].toSorted(
      (a, b) => amountOf(b) - amountOf(a),
    );
    for (const donation of biggestFirst) {
      money += amountOf(donation);
      const end = Math.min(total, Math.round(money / ballValue));
      const name = donation[DonationField.DonorName];
      patches.push({
        party: index,
        receiver: donation[DonationField.Receiver],
        balls: end - used,
        amount: amountOf(donation),
        donor: isUnnamedDonor(name) ? null : name,
      });
      used = end;
    }
    patches.push(...splitBundle(index, total - used, small[index]));
    return total;
  });

  const donors = groupByDonor(donations);
  const donorSums = (donor: string): DonorSum[] => {
    const sums = new Map<ReceiverId, DonorSum>();
    for (const donation of donors.get(donor) ?? []) {
      const receiver = donation[DonationField.Receiver];
      const entry = sums.get(receiver) ?? {
        party: partyOf(donation),
        receiver,
        sum: 0,
      };
      entry.sum += amountOf(donation);
      sums.set(receiver, entry);
    }
    return [...sums.values()].toSorted((a, b) => b.sum - a.sum);
  };

  return {
    patches,
    parties: parties.map((party, index) => ({
      ...party,
      balls: partyBalls[index],
    })),
    ballValue,
    balls: numbersSum(partyBalls),
    sum,
    donationCount: donations.length,
    bundledCount: sumBy(small, (list) => list.length),
    halfCount: countHalf(donations, sum),
    donorSums,
  };
};
