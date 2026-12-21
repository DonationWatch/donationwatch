import type { Donation } from "../types/donation";

import { DonationField, DonationType } from "../types/donation";
import { donationYear } from "./date";
import { isUnnamedDonor } from "./donor";
import { sumBy } from "./math";

export interface DonorConcentration {
  /** All disclosed donations except state funding. */
  total: number;
  /** Anonymous donations and pooled small donations (not a single named donor). */
  unnamedSum: number;
  /** Named donors sorted biggest first. */
  donors: { name: string; sum: number }[];
}

export interface DonorConcentrationSummary {
  total: number;
  namedDonorCount: number;
  topDonor?: { name: string; sum: number };
  top1Share: number;
  top5Share?: number;
  top10Share?: number;
  donorsForHalf?: number;
}

export function computeDonorConcentration(
  donations: Donation[],
): DonorConcentration {
  const byDonor = new Map<string, number>();
  let total = 0;
  let unnamedSum = 0;

  for (const d of donations) {
    if (d[DonationField.DonationType] === DonationType.PublicFunds) continue;
    const amount = d[DonationField.Amount];
    total += amount;
    const name = d[DonationField.DonorName];
    if (isUnnamedDonor(name)) {
      unnamedSum += amount;
      continue;
    }
    byDonor.set(name, (byDonor.get(name) ?? 0) + amount);
  }

  const donors = [...byDonor]
    .map(([name, sum]) => ({ name, sum }))
    .toSorted((a, b) => b.sum - a.sum);

  return { total, unnamedSum, donors };
}

/** Share of all disclosed non-state donations that the `n` biggest named donors gave. */
export function topDonorShare(c: DonorConcentration, n: number): number {
  return c.total ? sumBy(c.donors.slice(0, n), (d) => d.sum) / c.total : 0;
}

/** Smallest number of named donors that together gave half of all disclosed non-state donations. */
export function donorsForHalf(c: DonorConcentration): number | undefined {
  if (!c.total) return undefined;
  let acc = 0;
  for (const [i, d] of c.donors.entries()) {
    acc += d.sum;
    if (acc >= c.total / 2) return i + 1;
  }
  return undefined;
}

export function summarizeDonorConcentration(
  c: DonorConcentration,
): DonorConcentrationSummary | undefined {
  const topDonor = c.donors[0];
  if (!topDonor || !c.total) return undefined;

  const half = donorsForHalf(c);
  return {
    total: c.total,
    namedDonorCount: c.donors.length,
    topDonor,
    top1Share: topDonorShare(c, 1),
    ...(c.donors.length >= 5 ? { top5Share: topDonorShare(c, 5) } : {}),
    ...(c.donors.length >= 10 ? { top10Share: topDonorShare(c, 10) } : {}),
    ...(half !== undefined ? { donorsForHalf: half } : {}),
  };
}

export interface DonorChurnYear {
  year: string;
  /** First donation to the party in this year. */
  newCount: number;
  /** Gave in the year before and in this year. */
  stayedCount: number;
  /** Gave in an earlier year, not in the year before, and again in this year. */
  cameBackCount: number;
  /** Gave in the year before, not in this year. */
  lostCount: number;
  newSum: number;
  stayedSum: number;
  cameBackSum: number;
  /** Amount the lost donors gave in the year before. */
  lostSum: number;
  biggestNew?: { name: string; sum: number };
  biggestLost?: { name: string; sum: number };
  /** The year is still open or preliminary: donors counted as lost may still appear. */
  isPartial: boolean;
  /** The calendar year itself is still in progress (`year === currentYear`). */
  isInProgress?: boolean;
}

export interface DonorChurnSummary {
  firstYear: string;
  comparableYearCount: number;
  totalNew: number;
  totalCameBack: number;
  stayedCount: number;
  couldStayCount: number;
  lastComplete?: {
    year: string;
    newCount: number;
    newSum: number;
    stayedCount: number;
    stayedSum: number;
    cameBackCount: number;
    cameBackSum: number;
    lostCount: number;
    biggestNew?: { name: string; sum: number };
  };
  mostNew?: { year: string; newCount: number };
  mostLost?: {
    year: string;
    lostCount: number;
    biggestLost?: { name: string; sum: number };
  };
  partialYear?: string;
}

const biggest = (
  current: { name: string; sum: number } | undefined,
  name: string,
  sum: number,
) => (!current || sum > current.sum ? { name, sum } : current);

/**
 * Sorts the named donors of each year into new, stayed, came back and lost.
 * The groups add up from one year to the next:
 * donors(year) = new + stayed + came back, donors(year - 1) = stayed + lost.
 *
 * Every calendar year from the first to the last gets a row, so "the year
 * before" is always the calendar year before. "New" means "not seen in an
 * earlier year of `donations`", so a year filter changes the result.
 * Anonymous donations, pooled small donations and state funding are not
 * named donors and are left out.
 */
export function computeDonorChurn(
  donations: Donation[],
  currentYear: string,
  preliminaryDataSince?: string,
): DonorChurnYear[] {
  const byYear = new Map<number, Map<string, number>>();

  for (const d of donations) {
    if (d[DonationField.DonationType] === DonationType.PublicFunds) continue;
    const name = d[DonationField.DonorName];
    if (isUnnamedDonor(name)) continue;
    const year = Number(donationYear(d));
    const donors = byYear.get(year) ?? new Map<string, number>();
    donors.set(name, (donors.get(name) ?? 0) + d[DonationField.Amount]);
    byYear.set(year, donors);
  }
  if (!byYear.size) return [];

  const years = [...byYear.keys()];
  const first = Math.min(...years);
  const last = Math.max(...years);
  const seen = new Set<string>();
  const result: DonorChurnYear[] = [];

  for (let year = first; year <= last; year++) {
    const donors = byYear.get(year) ?? new Map<string, number>();
    const previous = byYear.get(year - 1) ?? new Map<string, number>();
    const yearStr = String(year);
    const isInProgress = yearStr === currentYear;
    const isPartial =
      yearStr >= currentYear ||
      (preliminaryDataSince !== undefined && yearStr >= preliminaryDataSince);
    const row: DonorChurnYear = {
      year: yearStr,
      newCount: 0,
      stayedCount: 0,
      cameBackCount: 0,
      lostCount: 0,
      newSum: 0,
      stayedSum: 0,
      cameBackSum: 0,
      lostSum: 0,
      isPartial,
      isInProgress,
    };
    for (const [name, sum] of donors) {
      if (previous.has(name)) {
        row.stayedCount++;
        row.stayedSum += sum;
      } else if (seen.has(name)) {
        row.cameBackCount++;
        row.cameBackSum += sum;
      } else {
        row.newCount++;
        row.newSum += sum;
        row.biggestNew = biggest(row.biggestNew, name, sum);
      }
    }
    for (const [name, sum] of previous) {
      if (donors.has(name)) continue;
      row.lostCount++;
      row.lostSum += sum;
      row.biggestLost = biggest(row.biggestLost, name, sum);
    }
    for (const name of donors.keys()) seen.add(name);
    result.push(row);
  }

  return result;
}

export function summarizeDonorChurn(
  rows: DonorChurnYear[],
): DonorChurnSummary | undefined {
  const firstRow = rows[0];
  if (!firstRow) return undefined;

  // The first year has no year before it, so every donor in it is "new".
  const comparable = rows.slice(1);
  const complete = comparable.filter((r) => !r.isPartial);
  const last = complete.at(-1);
  const inProgress = comparable.find((r) => r.isInProgress ?? r.isPartial);
  const totalNew = sumBy(rows, (r) => r.newCount);
  const totalCameBack = sumBy(rows, (r) => r.cameBackCount);
  const mostNewRow = comparable.toSorted((a, b) => b.newCount - a.newCount)[0];
  const mostLostRow = complete.toSorted((a, b) => b.lostCount - a.lostCount)[0];

  let stayedCount = 0;
  let couldStayCount = 0;
  for (const r of complete) {
    stayedCount += r.stayedCount;
    couldStayCount += r.stayedCount + r.lostCount;
  }

  return {
    firstYear: firstRow.year,
    comparableYearCount: comparable.length,
    totalNew,
    totalCameBack,
    stayedCount,
    couldStayCount,
    ...(last
      ? {
          lastComplete: {
            year: last.year,
            newCount: last.newCount,
            newSum: last.newSum,
            stayedCount: last.stayedCount,
            stayedSum: last.stayedSum,
            cameBackCount: last.cameBackCount,
            cameBackSum: last.cameBackSum,
            lostCount: last.lostCount,
            ...(last.biggestNew ? { biggestNew: last.biggestNew } : {}),
          },
        }
      : {}),
    ...(mostNewRow?.newCount
      ? { mostNew: { year: mostNewRow.year, newCount: mostNewRow.newCount } }
      : {}),
    ...(mostLostRow?.lostCount
      ? {
          mostLost: {
            year: mostLostRow.year,
            lostCount: mostLostRow.lostCount,
            ...(mostLostRow.biggestLost
              ? { biggestLost: mostLostRow.biggestLost }
              : {}),
          },
        }
      : {}),
    ...(inProgress ? { partialYear: inProgress.year } : {}),
  };
}
