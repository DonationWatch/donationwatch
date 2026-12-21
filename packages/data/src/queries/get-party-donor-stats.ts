import type { CountryConfig } from "@donationwatch/core/types/country-config";
import type { Donation } from "@donationwatch/core/types/donation";
import type { DonorInterestMap } from "@donationwatch/core/types/interests";
import type {
  DonorChurnSummary,
  DonorConcentrationSummary,
} from "@donationwatch/core/utils/donor-insights";
import type { ElectionCyclesHeadline } from "@donationwatch/core/utils/election-cycles";

import {
  DonationField,
  DonationType,
} from "@donationwatch/core/types/donation";
import { DonorType } from "@donationwatch/core/types/donor";
import { currentYear, donationYear } from "@donationwatch/core/utils/date";
import { isPooledDonor } from "@donationwatch/core/utils/donor";
import {
  computeDonorChurn,
  computeDonorConcentration,
  summarizeDonorChurn,
  summarizeDonorConcentration,
} from "@donationwatch/core/utils/donor-insights";
import {
  computeElectionCycles,
  summarizeElectionCycles,
  toElectionCyclesHeadline,
} from "@donationwatch/core/utils/election-cycles";
import { Features, hasFeature } from "@donationwatch/core/utils/features";

import type { InterestsSummary } from "./aggregate-interests";
import type { OriginalReceiversSummary } from "./original-receivers";

import { summarizeDonationInterests } from "./aggregate-interests";
import { summarizeOriginalReceivers } from "./original-receivers";

const TOP_DONORS_TO_SHOW = 5;
const TOP_LATEST_YEAR_DONORS_TO_SHOW = 3;

export interface DonorSum {
  name: string;
  sum: number;
}

export interface PartyLatestYearStats {
  // Most recent calendar year with at least one donation (may still be in progress)
  year: string;
  sum: number;
  count: number;
  topDonors: DonorSum[];
}

const rankDonorSums = (
  donorSums: Record<string, number>,
  limit: number,
): DonorSum[] =>
  Object.entries(donorSums)
    .map(([name, sum]) => ({ name, sum }))
    .toSorted((a, b) => b.sum - a.sum)
    .slice(0, limit);

export interface DonorTypeYearStats {
  sum: number;
  count: number;
  // Largest named donor of this type in this year; omitted when only pooled donors gave
  topDonor?: DonorSum;
}

// Donor type totals by calendar year ("2025" → type → totals)
export type DonorTypesByYear = Record<
  string,
  Partial<Record<DonorType, DonorTypeYearStats>>
>;

export interface PartyDonorStats {
  /**
   * The clock (`now`) of the run. Churn and the election cycles depend on it;
   * the client recomputes with the same clock, so the text does not change
   * after a year boundary when the data is not rebuilt yet.
   */
  computedAt: number;
  sum: number;
  count: number;
  firstDonationDate: string;
  topDonors: DonorSum[];
  biggestSingularDonation?: {
    amount: number;
    donor: string;
    date: string;
  };
  biggestDonor?: DonorSum;
  frequentDonor?: {
    name: string;
    count: number;
    sum: number;
  };
  latestYear?: PartyLatestYearStats;
  donorTypes: Partial<Record<DonorType, { sum: number; count: number }>>;
  donorTypesByYear: DonorTypesByYear;
  donationTypes: Partial<Record<DonationType, { sum: number; count: number }>>;
  concentration?: DonorConcentrationSummary;
  churn?: DonorChurnSummary;
  electionCycles?: ElectionCyclesHeadline;
  /** Industry and lobby-group totals; lets the server render the interests text. */
  interests?: InterestsSummary;
  /** Committees that passed donations on to the party (US); lets the server render the committee text. */
  originalReceivers?: OriginalReceiversSummary;
}

// The stats the party donors page sends to the client. The per-year donor
// types stay on the server; the page derives its answer sentence from them.
export type ClientPartyDonorStats = Omit<PartyDonorStats, "donorTypesByYear">;

export const toClientPartyDonorStats = ({
  donorTypesByYear: _,
  ...stats
}: PartyDonorStats): ClientPartyDonorStats => stats;

export type CountryPartyDonorStats = Record<string, PartyDonorStats>;

export interface PartyDonorStatsOptions {
  /** The clock; `currentYear` and the running election cycle follow it. */
  now?: number;
  /** Year that counts as still in progress; defaults to the year of `now`. */
  currentYear?: string;
  /** Adds the election cycle headline when the country publishes full dates. */
  country?: Pick<
    CountryConfig,
    "markers" | "minYear" | "features" | "preliminaryDataSince"
  >;
  /** Name-keyed donor interests; adds the interests summary when the country has them. */
  donorInterests?: DonorInterestMap;
}

export const computePartyDonorStats = (
  partyId: string,
  donations: Donation[],
  {
    now = Date.now(),
    currentYear: thisYear = currentYear(now),
    country,
    donorInterests,
  }: PartyDonorStatsOptions = {},
): PartyDonorStats | null => {
  let sum = 0;
  let count = 0;
  let firstDonationDate: string | undefined;
  const partyDonations: Donation[] = [];
  const donorDonations: Record<string, number> = {};
  const donorDonationCounts: Record<string, number> = {};
  const donorTypes: Partial<Record<DonorType, { sum: number; count: number }>> =
    {};
  const donationTypes: Partial<
    Record<DonationType, { sum: number; count: number }>
  > = {};

  let biggestSingularDonation:
    | {
        amount: number;
        donor: string;
        date: string;
      }
    | undefined;

  for (const donation of donations) {
    if (donation[DonationField.Receiver] !== partyId) continue;
    partyDonations.push(donation);

    const amount = donation[DonationField.Amount];
    const donor = donation[DonationField.DonorName];
    const date = donation[DonationField.Date];

    if (firstDonationDate === undefined) {
      firstDonationDate = date;
    }

    sum += amount;
    count += 1;

    if (!isPooledDonor(donor)) {
      donorDonations[donor] = (donorDonations[donor] ?? 0) + amount;
      donorDonationCounts[donor] = (donorDonationCounts[donor] ?? 0) + 1;
    }

    if (!biggestSingularDonation || biggestSingularDonation.amount < amount) {
      biggestSingularDonation = {
        amount,
        donor,
        date,
      };
    }

    const donorType = donation[DonationField.DonorType] ?? DonorType.Other;
    donorTypes[donorType] ??= { sum: 0, count: 0 };
    donorTypes[donorType].sum += amount;
    donorTypes[donorType].count += 1;

    const donationType =
      donation[DonationField.DonationType] ?? DonationType.Money;
    donationTypes[donationType] ??= { sum: 0, count: 0 };
    donationTypes[donationType].sum += amount;
    donationTypes[donationType].count += 1;
  }

  if (count === 0 || firstDonationDate === undefined) {
    return null;
  }

  const topDonors = rankDonorSums(donorDonations, TOP_DONORS_TO_SHOW);

  let biggestDonor: DonorSum | undefined;
  for (const [name, donorSum] of Object.entries(donorDonations)) {
    if (!biggestDonor || biggestDonor.sum < donorSum) {
      biggestDonor = { name, sum: donorSum };
    }
  }

  let maxDonationCount = 0;
  for (const donorCount of Object.values(donorDonationCounts)) {
    if (donorCount > maxDonationCount) {
      maxDonationCount = donorCount;
    }
  }

  const mostFrequentDonors = Object.entries(donorDonationCounts)
    .filter(([, donorCount]) => donorCount === maxDonationCount)
    .map(([name, donorCount]) => ({
      name,
      count: donorCount,
      sum: donorDonations[name],
    }));

  const frequentDonor =
    mostFrequentDonors.length === 1 ? mostFrequentDonors[0] : undefined;

  const latestYear = computeLatestYearStats(partyDonations);
  const donorTypesByYear = computeDonorTypesByYear(partyDonations);

  const concentration = summarizeDonorConcentration(
    computeDonorConcentration(partyDonations),
  );
  const churn = summarizeDonorChurn(
    computeDonorChurn(partyDonations, thisYear, country?.preliminaryDataSince),
  );
  const cycleSummary =
    country && hasFeature(country, Features.Date)
      ? summarizeElectionCycles(
          computeElectionCycles(partyDonations, country, now).cycles,
        )
      : undefined;
  const electionCycles = cycleSummary
    ? toElectionCyclesHeadline(cycleSummary)
    : undefined;

  const interests =
    country && donorInterests && hasFeature(country, Features.DonorInterests)
      ? summarizeDonationInterests(partyDonations, donorInterests)
      : undefined;

  const originalReceivers = summarizeOriginalReceivers(partyDonations);

  return {
    computedAt: now,
    sum,
    count,
    firstDonationDate,
    topDonors,
    ...(biggestSingularDonation ? { biggestSingularDonation } : {}),
    ...(biggestDonor ? { biggestDonor } : {}),
    ...(frequentDonor ? { frequentDonor } : {}),
    ...(latestYear ? { latestYear } : {}),
    donorTypes,
    donorTypesByYear,
    donationTypes,
    ...(concentration ? { concentration } : {}),
    ...(churn ? { churn } : {}),
    ...(electionCycles ? { electionCycles } : {}),
    ...(interests ? { interests } : {}),
    ...(originalReceivers ? { originalReceivers } : {}),
  };
};

const computeLatestYearStats = (
  partyDonations: Donation[],
): PartyLatestYearStats | undefined => {
  let year: string | undefined;
  for (const donation of partyDonations) {
    const dYear = donationYear(donation);
    if (year === undefined || dYear > year) {
      year = dYear;
    }
  }
  if (year === undefined) return undefined;

  let sum = 0;
  let count = 0;
  const donorSums: Record<string, number> = {};
  for (const donation of partyDonations) {
    if (!donation[DonationField.Date].startsWith(year)) continue;
    const amount = donation[DonationField.Amount];
    const donor = donation[DonationField.DonorName];
    sum += amount;
    count += 1;
    if (isPooledDonor(donor)) continue;
    donorSums[donor] = (donorSums[donor] ?? 0) + amount;
  }

  return {
    year,
    sum,
    count,
    topDonors: rankDonorSums(donorSums, TOP_LATEST_YEAR_DONORS_TO_SHOW),
  };
};

const computeDonorTypesByYear = (
  partyDonations: Donation[],
): DonorTypesByYear => {
  const donorSums: Record<
    string,
    Partial<Record<DonorType, Record<string, number>>>
  > = {};
  const result: DonorTypesByYear = {};

  for (const donation of partyDonations) {
    const year = donationYear(donation);
    const donorType = donation[DonationField.DonorType] ?? DonorType.Other;
    const amount = donation[DonationField.Amount];
    const donor = donation[DonationField.DonorName];

    result[year] ??= {};
    const typeStats = (result[year][donorType] ??= {
      sum: 0,
      count: 0,
    });
    typeStats.sum += amount;
    typeStats.count += 1;
    if (isPooledDonor(donor)) continue;

    donorSums[year] ??= {};
    const sums = (donorSums[year][donorType] ??= {});
    sums[donor] = (sums[donor] ?? 0) + amount;
    if (sums[donor] > (typeStats.topDonor?.sum ?? 0)) {
      typeStats.topDonor = { name: donor, sum: sums[donor] };
    }
  }

  return result;
};
