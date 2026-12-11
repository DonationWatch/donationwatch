import type { CountryConfig } from "../types/country-config";
import type { Donation } from "../types/donation";

import { DonationField } from "../types/donation";
import { isYearOnlyDate } from "./date";

const DAY_MS = 86_400_000;
/** Cycle length used when a country has only one election date. */
const DEFAULT_CYCLE_DAYS = 1461;

export interface ElectionCycle {
  /** Election that ends the cycle, as a timestamp. */
  election: number;
  /** Year of the election that ends the cycle. */
  year: string;
  /** Cycle that runs until the next election, still in progress. */
  isCurrent: boolean;
  /** True when the next election date is estimated from the previous cycle. */
  isElectionEstimated: boolean;
  /** Days between the start of the cycle and its election. */
  lengthDays: number;
  /** Cumulative sum per donation day, earliest first: `[daysBeforeElection, cumulativeSum]`. */
  points: [number, number][];
  sum: number;
}

/**
 * Next election when none is scheduled: one cycle after the last election. An
 * overdue estimate moves on by full-length cycles until it is after `now`.
 */
const estimateNextElection = (
  lastPast: number,
  lastGap: number,
  now: number,
) => {
  let estimate = lastPast + lastGap;
  const step = Math.max(lastGap, DEFAULT_CYCLE_DAYS * DAY_MS);
  while (estimate <= now) estimate += step;
  return estimate;
};

export interface ElectionCyclesResult {
  cycles: ElectionCycle[];
  /** Donations left out because their source publishes only a year. */
  yearOnlyCount: number;
}

/**
 * Splits donations into election cycles, from one election to the next, so
 * cycles can be compared by days before election day. The first cycle starts
 * one cycle length before the first election; cycles that start before the
 * country's data does are dropped because they would look incomplete. Donations
 * after the last past election form the current cycle, which ends at the next
 * scheduled election or, without one, at an estimated date: one cycle length
 * after the last election, moved on by whole cycles until it is in the future
 * (a snap election makes the last cycle short, and a country's list of
 * elections can lag). The current cycle is never left out, because that would
 * drop its donations.
 */
export function computeElectionCycles(
  donations: Donation[],
  country: Pick<CountryConfig, "markers" | "minYear">,
  now: number,
): ElectionCyclesResult {
  const dates = [...new Set(country.markers.dates)]
    .map((d) => new Date(d).getTime())
    .toSorted((a, b) => a - b);
  const past = dates.filter((d) => d <= now);
  if (!past.length) return { cycles: [], yearOnlyCount: 0 };

  const gaps = past.slice(1).map((d, i) => d - past[i]);
  const firstGap = gaps[0] ?? DEFAULT_CYCLE_DAYS * DAY_MS;
  const lastGap = gaps.at(-1) ?? DEFAULT_CYCLE_DAYS * DAY_MS;
  const lastPast = past[past.length - 1];
  const next = dates.find((d) => d > now);
  const ends = [...past, next ?? estimateNextElection(lastPast, lastGap, now)];
  const dataStart = new Date(`${country.minYear}-01-01`).getTime();

  const cycles = ends.map((election, i): ElectionCycle & { start: number } => {
    const start = i === 0 ? election - firstGap : ends[i - 1];
    const isCurrent = i === ends.length - 1;
    return {
      election,
      start,
      year: String(new Date(election).getUTCFullYear()),
      isCurrent,
      isElectionEstimated: isCurrent && next === undefined,
      lengthDays: Math.round((election - start) / DAY_MS),
      points: [],
      sum: 0,
    };
  });

  let yearOnlyCount = 0;
  const sorted = donations.toSorted((a, b) =>
    a[DonationField.Date].localeCompare(b[DonationField.Date]),
  );
  for (const donation of sorted) {
    const date = donation[DonationField.Date];
    if (isYearOnlyDate(date)) {
      yearOnlyCount++;
      continue;
    }
    const time = new Date(date).getTime();
    const cycle = cycles.find((c) => time > c.start && time <= c.election);
    if (!cycle) continue;
    const days = Math.round((cycle.election - time) / DAY_MS);
    cycle.sum += donation[DonationField.Amount];
    const last = cycle.points.at(-1);
    if (last?.[0] === days) {
      last[1] = cycle.sum;
    } else {
      cycle.points.push([days, cycle.sum]);
    }
  }

  return {
    cycles: cycles
      .filter((c) => c.start >= dataStart && c.points.length > 0)
      .map(({ start: _start, ...cycle }) => cycle),
    yearOnlyCount,
  };
}

export interface ElectionCyclesSummary {
  /** Most recent completed cycle with donations. */
  latest: ElectionCycle;
  /** The latest cycle raised more than every earlier completed cycle. */
  isRecord: boolean;
  current?: ElectionCycle;
}

/**
 * Headline facts of the latest completed cycle, small enough to pre-compute
 * per party and show before the donations load.
 */
export interface ElectionCyclesHeadline {
  latestYear: string;
  latestSum: number;
  finalStretchSum: number;
  isRecord: boolean;
}

export const ELECTION_CYCLE_FINAL_DAYS = 90;

/** Cumulative sum of a cycle at `days` before its election day. */
export const cycleSumAt = (cycle: ElectionCycle, days: number): number =>
  cycle.points.findLast(([d]) => d >= days)?.[1] ?? 0;

/** Donations in the final {@link ELECTION_CYCLE_FINAL_DAYS} days of a cycle. */
export const finalStretchSum = (cycle: ElectionCycle): number =>
  cycle.sum - cycleSumAt(cycle, ELECTION_CYCLE_FINAL_DAYS + 1);

export const toElectionCyclesHeadline = (
  summary: ElectionCyclesSummary,
): ElectionCyclesHeadline => ({
  latestYear: summary.latest.year,
  latestSum: summary.latest.sum,
  finalStretchSum: finalStretchSum(summary.latest),
  isRecord: summary.isRecord,
});

/** Headline facts; undefined when there is nothing to compare. */
export function summarizeElectionCycles(
  cycles: ElectionCycle[],
): ElectionCyclesSummary | undefined {
  const completed = cycles.filter((c) => !c.isCurrent);
  const latest = completed.at(-1);
  if (!latest || cycles.length < 2) return undefined;

  return {
    latest,
    isRecord:
      completed.length > 1 &&
      completed.every((c) => c === latest || c.sum < latest.sum),
    current: cycles.find((c) => c.isCurrent),
  };
}
