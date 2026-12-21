import type {
  CountryElectionResults,
  ElectionRecord,
  PartyElectionResult,
} from "../types/election-results";

/** Share of `part` in `total` as a percentage with one decimal place. */
export const sharePercent = (part: number, total: number): number =>
  Math.round((part / total) * 1000) / 10;

/** Finds the official election record for a given calendar year. */
export function findElectionForYear(
  data: CountryElectionResults | undefined,
  year: string,
): ElectionRecord | undefined {
  if (!data) return undefined;
  return data.elections.find((election) => election.year === year);
}

/**
 * Finds the latest official election whose year falls inside `years`
 * (e.g. for a legislative period `["2022", "2023", "2024", "2025"]`, returns
 * the 2025 election; for a non-election single year, returns undefined).
 */
export function findElectionForYears(
  data: CountryElectionResults | undefined,
  years: readonly string[],
): ElectionRecord | undefined {
  if (!data || years.length === 0) return undefined;
  const yearSet = new Set(years);
  for (let i = data.elections.length - 1; i >= 0; i--) {
    if (yearSet.has(data.elections[i].year)) {
      return data.elections[i];
    }
  }
  return undefined;
}

/** Looks up a single party's result in a given election year. */
export function getPartyElectionResult(
  data: CountryElectionResults | undefined,
  year: string,
  partyId: string,
): { election: ElectionRecord; result: PartyElectionResult } | undefined {
  const election = findElectionForYear(data, year);
  if (!election) return undefined;
  const result = election.results[partyId];
  if (!result) return undefined;
  return { election, result };
}

/** Returns a year-keyed map of a single party's election results. */
export function getPartyElectionResultsByYear(
  data: CountryElectionResults | undefined,
  partyId: string,
): Record<string, PartyElectionResult> {
  if (!data) return {};
  const byYear: Record<string, PartyElectionResult> = {};
  for (const election of data.elections) {
    const result = election.results[partyId];
    if (result) {
      byYear[election.year] = result;
    }
  }
  return byYear;
}

export interface DonationVsVoteRow {
  partyId: string;
  donationSum: number;
  donationCount: number;
  /** Share of disclosed donations in [0, 100]. */
  donationShare: number;
  /** Share of official valid votes in [0, 100]. */
  voteShare: number;
  votes?: number;
  seats?: number;
  seatShare?: number;
  inGovernment?: boolean;
  /** Disclosed donations divided by official valid votes, when vote counts exist. */
  amountPerVote?: number;
}

/**
 * Joins party donation totals for a period with official results from an
 * election. Only parties that either received donations in the period (and
 * contested the election) or have both a tracked entry and > 0% vote share are
 * included, ordered by the higher of donation share or vote share so major
 * electoral and fundraising parties appear together.
 */
export function computeDonationVsVoteShare(
  sums: readonly (readonly [string, { sum: number; count: number }])[],
  totalSum: number,
  election: ElectionRecord,
): DonationVsVoteRow[] {
  const sumMap = new Map(sums.map(([partyId, stats]) => [partyId, stats]));
  const partyIds = new Set<string>();

  for (const [partyId, stats] of sums) {
    if (stats.sum > 0 && election.results[partyId]) {
      partyIds.add(partyId);
    }
  }
  for (const [partyId, result] of Object.entries(election.results)) {
    if (result.voteShare > 0 && sumMap.has(partyId)) {
      partyIds.add(partyId);
    }
  }

  const rows: DonationVsVoteRow[] = [];
  for (const partyId of partyIds) {
    const result = election.results[partyId];
    if (!result) continue;
    const stats = sumMap.get(partyId) ?? { sum: 0, count: 0 };
    const donationShare = totalSum > 0 ? (stats.sum / totalSum) * 100 : 0;
    const amountPerVote =
      result.votes && result.votes > 0 ? stats.sum / result.votes : undefined;

    rows.push({
      partyId,
      donationSum: stats.sum,
      donationCount: stats.count,
      donationShare,
      voteShare: result.voteShare,
      ...(result.votes !== undefined ? { votes: result.votes } : {}),
      ...(result.seats !== undefined ? { seats: result.seats } : {}),
      ...(result.seatShare !== undefined
        ? { seatShare: result.seatShare }
        : {}),
      ...(result.inGovernment !== undefined
        ? { inGovernment: result.inGovernment }
        : {}),
      ...(amountPerVote !== undefined ? { amountPerVote } : {}),
    });
  }

  return rows.toSorted(
    (a, b) =>
      Math.max(b.donationShare, b.voteShare) -
        Math.max(a.donationShare, a.voteShare) || b.donationSum - a.donationSum,
  );
}
