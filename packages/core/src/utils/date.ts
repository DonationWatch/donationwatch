import type { IsoDate } from "../types/brand";
import type { Donation } from "../types/donation";

import { DonationField } from "../types/donation";

/** Milliseconds in a day. */
export const DAY_MS = 86_400_000;

export const dateDiffInDays = (a: Date, b: Date): number => {
  // Discard the time and time-zone information.
  const utc1 = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const utc2 = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());

  return Math.floor((utc2 - utc1) / DAY_MS);
};

export const donationYear = (
  donation: Pick<Donation, DonationField.Date>,
): string => donation[DonationField.Date].substring(0, 4);

/** Some sources only publish the year of a donation (`"2024"`). */
export const isYearOnlyDate = (date: string): boolean => date.length <= 4;

/**
 * Whether any of `years` is the current calendar year or later, so its
 * figures are still incomplete. Call it on the server only: pages are
 * statically generated and a client-side clock read would mismatch on hydration.
 */
export const isYearInProgress = (
  years: string | readonly string[],
  now: Date | number = new Date(),
): boolean => {
  const thisYear = currentYear(now);
  return (typeof years === "string" ? [years] : years).some(
    (year) => year >= thisYear,
  );
};

/**
 * The calendar year (`"2025"`) of `now` in UTC, so it agrees with toIsoDate().
 * Use it instead of getFullYear(), which uses the local time zone.
 */
export const currentYear = (now: Date | number = new Date()): string =>
  String(new Date(now).getUTCFullYear());

/** Format a Date or epoch timestamp as a UTC ISO calendar date (`YYYY-MM-DD`). */
export const toIsoDate = (date: Date | number = new Date()): IsoDate =>
  (date instanceof Date ? date : new Date(date))
    .toISOString()
    .slice(0, 10) as IsoDate;

/**
 * Builds a calendar date from its parts and pads month and day to two digits.
 * Throws for a year that is not four digits or for a date that does not exist.
 */
export const formatIsoDate = (
  year: string | number,
  month: string | number,
  day: string | number,
): IsoDate => {
  const [y, m, d] = [year, month, day].map((part) => String(part).trim());
  const isoDate = `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
  if (
    !/^\d{4}$/.test(y) ||
    !/^\d{1,2}$/.test(m) ||
    !/^\d{1,2}$/.test(d) ||
    !(toIsoDate(Date.UTC(Number(y), Number(m) - 1, Number(d))) === isoDate)
  ) {
    throw new Error(`Invalid date: ${y}-${m}-${d}`);
  }
  return isoDate as IsoDate;
};

/** Parses a day-month-year date such as `"07.03.2024"` (`separator: "."`). */
export const parseDmyDate = (value: string, separator: string): IsoDate => {
  const parts = value.trim().split(separator);
  if (parts.length !== 3) {
    throw new Error(`Invalid date: ${value}`);
  }
  const [day, month, year] = parts;
  return formatIsoDate(year, month, day);
};

/**
 * Parses a Minguo (ROC) calendar date written without separators, such as
 * `"1130101"` (year 113 = 2024) or `"990315"`, as used by Taiwanese agencies.
 */
export const parseRocDate = (value: string): IsoDate => {
  const match = value.trim().match(/^(\d{2,3})(\d{2})(\d{2})$/);
  // the calendar starts with year 1 (1912)
  if (!match || Number(match[1]) < 1) {
    throw new Error(`Invalid date: ${value}`);
  }
  const [, rocYear, month, day] = match;
  return formatIsoDate(Number(rocYear) + 1911, month, day);
};

export const adjustDays = (isoDate: IsoDate, deltaInDays: number): IsoDate => {
  const date = new Date(isoDate + "T00:00:00Z");
  date.setUTCDate(date.getUTCDate() + deltaInDays);
  return toIsoDate(date);
};

export const fillYears = (from: string, to: string): string[] => {
  const filled: string[] = [];
  const fromYear = Number(from);
  const toYear = Number(to);

  for (let year = fromYear; year <= toYear; year++) {
    filled.push(String(year));
  }
  return filled;
};

/**
 * The preliminary part of `years` as a label: `"2026"` for one year,
 * `"2024–2026"` for more. `undefined` when none of `years` is preliminary.
 */
export const preliminaryPeriod = (
  years: readonly string[],
  preliminaryDataSince: string | undefined,
): string | undefined => {
  if (preliminaryDataSince === undefined) return undefined;

  const preliminaryYears = years
    .filter((year) => year >= preliminaryDataSince)
    .toSorted();
  const first = preliminaryYears.at(0);
  const last = preliminaryYears.at(-1);

  if (first === undefined || last === undefined) return undefined;
  return first === last ? first : `${first}–${last}`;
};
