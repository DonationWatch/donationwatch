import type { IsoDate } from "../types/brand";
import type { Donation } from "../types/donation";

import { DonationField } from "../types/donation";

export const dateDiffInDays = (a: Date, b: Date): number => {
  const _MS_PER_DAY = 1000 * 60 * 60 * 24;
  // Discard the time and time-zone information.
  const utc1 = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const utc2 = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());

  return Math.floor((utc2 - utc1) / _MS_PER_DAY);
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
  now = new Date(),
): boolean => {
  const currentYear = String(now.getFullYear());
  return (typeof years === "string" ? [years] : years).some(
    (year) => year >= currentYear,
  );
};

export const adjustDays = (isoDate: IsoDate, deltaInDays: number): IsoDate => {
  const date = new Date(isoDate + "T00:00:00Z");
  date.setUTCDate(date.getUTCDate() + deltaInDays);
  return date.toISOString().split("T")[0] as IsoDate;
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
