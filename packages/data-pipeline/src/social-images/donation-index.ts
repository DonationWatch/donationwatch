import type { Donation, ReceiverId } from "@donationwatch/core/types/donation";

import { DonationField } from "@donationwatch/core/types/donation";
import { donationYear } from "@donationwatch/core/utils/date";
import { isPooledDonor } from "@donationwatch/core/utils/donor";

export interface PrecomputedDonorData {
  totalSum: number;
  donationCount: number;
  sums: Array<[ReceiverId, { sum: number; count: number }]>;
  yearRange: [string, string] | null;
}

export interface PrecomputedPartyData {
  partyDonationsSum: number;
  donationCount: number;
  top5Donors: Array<{ name: string; sum: number; count: number }>;
}

export interface CountryDonationIndex {
  donors: Map<string, PrecomputedDonorData>;
  parties: Map<ReceiverId, PrecomputedPartyData>;
}

export const EMPTY_DONOR_DATA: PrecomputedDonorData = {
  totalSum: 0,
  donationCount: 0,
  sums: [],
  yearRange: null,
};

export const EMPTY_PARTY_DATA: PrecomputedPartyData = {
  partyDonationsSum: 0,
  donationCount: 0,
  top5Donors: [],
};

interface DonorAccumulator {
  totalSum: number;
  donationCount: number;
  partyStats: Map<ReceiverId, { sum: number; count: number }>;
  minYear: string;
  maxYear: string;
}

interface PartyAccumulator {
  partyDonationsSum: number;
  donationCount: number;
  donorAgg: Map<string, { name: string; sum: number; count: number }>;
}

const createDonorAccumulator = (): DonorAccumulator => ({
  totalSum: 0,
  donationCount: 0,
  partyStats: new Map(),
  minYear: "",
  maxYear: "",
});

const addDonorDonation = (acc: DonorAccumulator, d: Donation): void => {
  const amount = d[DonationField.Amount];
  const partyId = d[DonationField.Receiver];
  acc.totalSum += amount;
  acc.donationCount += 1;

  const prev = acc.partyStats.get(partyId);
  if (prev) {
    prev.sum += amount;
    prev.count += 1;
  } else {
    acc.partyStats.set(partyId, { sum: amount, count: 1 });
  }

  const year = donationYear(d);
  if (year) {
    if (!acc.minYear || year < acc.minYear) {
      acc.minYear = year;
    }
    if (!acc.maxYear || year > acc.maxYear) {
      acc.maxYear = year;
    }
  }
};

const finalizeDonorAccumulator = (
  acc: DonorAccumulator,
): PrecomputedDonorData => ({
  totalSum: acc.totalSum,
  donationCount: acc.donationCount,
  sums: Array.from(acc.partyStats.entries()).toSorted(
    ([, a], [, b]) => b.sum - a.sum,
  ),
  yearRange: acc.minYear && acc.maxYear ? [acc.minYear, acc.maxYear] : null,
});

const createPartyAccumulator = (): PartyAccumulator => ({
  partyDonationsSum: 0,
  donationCount: 0,
  donorAgg: new Map(),
});

const addPartyDonation = (acc: PartyAccumulator, d: Donation): void => {
  const donorName = d[DonationField.DonorName];
  const amount = d[DonationField.Amount];
  acc.partyDonationsSum += amount;
  acc.donationCount += 1;
  // pools are part of the party's total, but not a donor to rank
  if (isPooledDonor(donorName)) return;

  const prev = acc.donorAgg.get(donorName);
  if (prev) {
    prev.sum += amount;
    prev.count += 1;
  } else {
    acc.donorAgg.set(donorName, { name: donorName, sum: amount, count: 1 });
  }
};

const finalizePartyAccumulator = (
  acc: PartyAccumulator,
): PrecomputedPartyData => ({
  partyDonationsSum: acc.partyDonationsSum,
  donationCount: acc.donationCount,
  top5Donors: Array.from(acc.donorAgg.values())
    .toSorted((a, b) => b.sum - a.sum)
    .slice(0, 5),
});

export const computeDonorData = (
  donations: Donation[],
  donorName: string,
): PrecomputedDonorData => {
  const acc = createDonorAccumulator();
  for (const d of donations) {
    if (d[DonationField.DonorName] === donorName) {
      addDonorDonation(acc, d);
    }
  }
  return finalizeDonorAccumulator(acc);
};

export const computePartyData = (
  donations: Donation[],
  partyId: ReceiverId,
): PrecomputedPartyData => {
  const acc = createPartyAccumulator();
  for (const d of donations) {
    if (d[DonationField.Receiver] === partyId) {
      addPartyDonation(acc, d);
    }
  }
  return finalizePartyAccumulator(acc);
};

/**
 * Aggregates donor and party OG image metrics in a single linear pass over a country's donations.
 */
export const buildCountryDonationIndex = (
  donations: Donation[],
  targetDonorNames: Set<string>,
): CountryDonationIndex => {
  const donorAccumulators = new Map<string, DonorAccumulator>();
  const partyAccumulators = new Map<ReceiverId, PartyAccumulator>();

  for (const d of donations) {
    const donorName = d[DonationField.DonorName];
    const partyId = d[DonationField.Receiver];

    let partyAcc = partyAccumulators.get(partyId);
    if (!partyAcc) {
      partyAcc = createPartyAccumulator();
      partyAccumulators.set(partyId, partyAcc);
    }
    addPartyDonation(partyAcc, d);

    if (!targetDonorNames.has(donorName)) {
      continue;
    }

    let donorAcc = donorAccumulators.get(donorName);
    if (!donorAcc) {
      donorAcc = createDonorAccumulator();
      donorAccumulators.set(donorName, donorAcc);
    }
    addDonorDonation(donorAcc, d);
  }

  const donors = new Map<string, PrecomputedDonorData>();
  for (const [donorName, acc] of donorAccumulators) {
    donors.set(donorName, finalizeDonorAccumulator(acc));
  }

  const parties = new Map<ReceiverId, PrecomputedPartyData>();
  for (const [partyId, acc] of partyAccumulators) {
    parties.set(partyId, finalizePartyAccumulator(acc));
  }

  return { donors, parties };
};
