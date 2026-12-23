import type { IsoDate } from "../types/brand";
import type { Currency } from "../types/country";
import type { CountryConfig } from "../types/country-config";
import type {
  BrowserBasedLocale,
  ConstLocale,
  ImageLocale,
  MetadataLocale,
} from "./locales";

import { isYearOnlyDate } from "./date";
import { createIntlCache } from "./intl-cache";

/**
 * Fraction digits per currency (ISO 4217 minor unit). Set explicitly because
 * the default comes from the engine's CLDR data, which differs between Node
 * and browsers (RSD: 2 in Node, 0 in Chrome) and would make server-rendered
 * amounts fail hydration.
 */
const CURRENCY_FRACTION_DIGITS: Record<Currency, number> = {
  AUD: 2,
  BRL: 2,
  CAD: 2,
  CHF: 2,
  CZK: 2,
  EUR: 2,
  GBP: 2,
  GEL: 2,
  NOK: 2,
  RSD: 2,
  SEK: 2,
  UAH: 2,
  USD: 2,
  ZAR: 2,
  TWD: 2,
};

const currencyFormatter = createIntlCache(
  (locale: BrowserBasedLocale, currency: Currency) =>
    new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      minimumFractionDigits: CURRENCY_FRACTION_DIGITS[currency],
      maximumFractionDigits: CURRENCY_FRACTION_DIGITS[currency],
    }),
);
const currencyWholeFormatter = createIntlCache(
  (locale: BrowserBasedLocale, currency: Currency) =>
    new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }),
);
const currencyCompactFormatter = createIntlCache(
  (locale: BrowserBasedLocale | ImageLocale, currency: Currency) =>
    new Intl.NumberFormat(locale, {
      style: "currency",
      notation: "compact",
      currency,
    }),
);

export const formatCountryCurrency = (
  locale: BrowserBasedLocale | ImageLocale | MetadataLocale,
  amount: number,
  country: CountryConfig,
) => {
  return formatCurrency(locale, amount, country.currency);
};

export const formatCurrency = (
  locale: BrowserBasedLocale | ImageLocale | MetadataLocale,
  amount: number,
  currency: Currency,
) => {
  return currencyFormatter(locale, currency).format(amount);
};

/** Full amount without cents, for sums in prose ("£151,545,093"). */
export const formatWholeCountryCurrency = (
  locale: BrowserBasedLocale,
  amount: number,
  country: CountryConfig,
) => {
  return currencyWholeFormatter(locale, country.currency).format(amount);
};

export const formatCompactCountryCurrency = (
  locale: BrowserBasedLocale | ImageLocale | MetadataLocale,
  amount: number,
  country: CountryConfig,
) => {
  return formatCompactCurrency(locale, amount, country.currency);
};

export const formatCompactCurrency = (
  locale: BrowserBasedLocale | ImageLocale | MetadataLocale,
  amount: number,
  currency: Currency,
) => {
  return currencyCompactFormatter(locale, currency).format(amount);
};

const dateFormatter = createIntlCache(
  (locale) =>
    new Intl.DateTimeFormat(locale, {
      dateStyle: "long",
    }),
);
export const formatDate = (
  locale: ConstLocale | BrowserBasedLocale | ImageLocale,
  date: Date | number,
) => {
  return dateFormatter(locale).format(date);
};

const DONATION_DATE_STYLES = {
  long: { dateStyle: "long" },
  twoDigit: { year: "2-digit", month: "2-digit", day: "2-digit" },
  monthYear: { month: "long", year: "numeric" },
  year: { year: "numeric" },
} satisfies Record<string, Intl.DateTimeFormatOptions>;

export type DonationDateStyle = keyof typeof DONATION_DATE_STYLES;

const donationDateFormatter = createIntlCache(
  (locale: ConstLocale, style: DonationDateStyle) =>
    new Intl.DateTimeFormat(locale, {
      ...DONATION_DATE_STYLES[style],
      timeZone: "UTC",
    }),
);

/**
 * Formats a donation date as the source published it. Year-only dates
 * (`"2025"`) stay a bare year instead of becoming 1 January. ISO dates
 * (`"2025-05-09"`, `"2025-05"`) parse as UTC midnight, so they are formatted
 * in UTC: the reader's time zone can't shift them by a day, and server and
 * browser render the same text.
 */
export const formatDonationDate = (
  locale: ConstLocale | BrowserBasedLocale | ImageLocale | MetadataLocale,
  date: string,
  style: DonationDateStyle = "long",
) => {
  if (isYearOnlyDate(date)) return date;
  return donationDateFormatter(locale, style).format(new Date(date));
};

const mediumDateFormatter = createIntlCache(
  (locale: ConstLocale) =>
    new Intl.DateTimeFormat(locale, {
      dateStyle: "medium",
      timeZone: "UTC",
    }),
);
/**
 * Formats an ISO calendar date (`"2026-10-26"`) with `dateStyle: "medium"`.
 * The string parses as UTC midnight, so it is formatted in UTC: a server or
 * browser west of UTC can't show the previous day.
 */
export const formatMediumDate = (locale: ConstLocale, date: IsoDate) => {
  return mediumDateFormatter(locale).format(new Date(date));
};

const yearFormatter = createIntlCache(
  (locale) =>
    new Intl.DateTimeFormat(locale, {
      year: "numeric",
    }),
);

export const formatYear = (locale: BrowserBasedLocale, date: Date | number) => {
  return yearFormatter(locale).format(date);
};

const monthYearFormatter = createIntlCache(
  (locale: BrowserBasedLocale) =>
    new Intl.DateTimeFormat(locale, {
      month: "long",
      year: "numeric",
    }),
);
export const formatMonthYear = (
  locale: BrowserBasedLocale,
  date: Date | number,
) => {
  return monthYearFormatter(locale).format(date);
};

const twoDigitDateFormatter = createIntlCache(
  (locale: BrowserBasedLocale | ImageLocale) =>
    new Intl.DateTimeFormat(locale, {
      year: "2-digit",
      month: "2-digit",
      day: "2-digit",
    }),
);
export const formatTwoDigitDate = (
  locale: BrowserBasedLocale | ImageLocale,
  date: Date | number,
) => {
  return twoDigitDateFormatter(locale).format(date);
};

const relativeDateFormatter = createIntlCache(
  (locale: BrowserBasedLocale | ImageLocale) =>
    new Intl.RelativeTimeFormat(locale, {
      style: "short",
    }),
);
export const formatRelativeDate = (
  locale: BrowserBasedLocale | ImageLocale,
  diff: number,
  unit: Intl.RelativeTimeFormatUnit,
) => {
  if (diff === 0) return "";

  return relativeDateFormatter(locale).format(diff, unit);
};

const percentFormatter = createIntlCache(
  (locale: BrowserBasedLocale | ImageLocale | MetadataLocale) =>
    new Intl.NumberFormat(locale, {
      style: "percent",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }),
);
export const formatPercentFormat = (
  locale: BrowserBasedLocale | ImageLocale | MetadataLocale,
  value: number,
) => {
  return percentFormatter(locale).format(value);
};

const oneFractionPercentFormatter = createIntlCache(
  (locale: BrowserBasedLocale | ImageLocale) =>
    new Intl.NumberFormat(locale, {
      style: "percent",
      minimumFractionDigits: 0,
      maximumFractionDigits: 1,
    }),
);
export const formatOneFractionPercent = (
  locale: BrowserBasedLocale | ImageLocale,
  value: number,
) => {
  return oneFractionPercentFormatter(locale).format(value);
};

export const andFormatter = createIntlCache(
  (locale) =>
    new Intl.ListFormat(locale, {
      style: "long",
      type: "conjunction",
    }),
);
export const formatAnd = (
  locale: ConstLocale | BrowserBasedLocale | ImageLocale,
  values: string[],
): string => {
  return andFormatter(locale).format(values);
};

const monthNameFormatter = createIntlCache(
  (locale: ConstLocale | BrowserBasedLocale, month: "long" | "short") =>
    new Intl.DateTimeFormat(locale, { month }),
);
/** The 12 month names, January first. */
export const formatMonthNames = (
  locale: ConstLocale | BrowserBasedLocale,
  width: "long" | "short",
): string[] =>
  Array.from({ length: 12 }, (_, i) =>
    monthNameFormatter(locale, width).format(new Date(2021, i, 1)),
  );

const weekdayNameFormatter = createIntlCache(
  (locale: ConstLocale | BrowserBasedLocale, weekday: "long" | "short") =>
    new Intl.DateTimeFormat(locale, { weekday }),
);
/** The 7 weekday names, Sunday first. */
export const formatWeekdayNames = (
  locale: ConstLocale | BrowserBasedLocale,
  width: "long" | "short",
): string[] =>
  Array.from({ length: 7 }, (_, i) =>
    // 6 June 2021 is a Sunday.
    weekdayNameFormatter(locale, width).format(new Date(2021, 5, 6 + i)),
  );

const numberFormatter = createIntlCache(
  (locale: BrowserBasedLocale | ImageLocale | MetadataLocale) =>
    new Intl.NumberFormat(locale),
);
export const formatNumber = (
  locale: BrowserBasedLocale | ImageLocale | MetadataLocale,
  value: number,
): string => {
  return numberFormatter(locale).format(value);
};

const compactNumberFormatter = createIntlCache(
  (locale: BrowserBasedLocale | ImageLocale | MetadataLocale) =>
    new Intl.NumberFormat(locale, {
      notation: "compact",
      maximumFractionDigits: 1,
    }),
);
export const formatCompactNumber = (
  locale: BrowserBasedLocale | ImageLocale | MetadataLocale,
  value: number,
): string => {
  return compactNumberFormatter(locale).format(value);
};

const oneFractionNumberFormatter = createIntlCache(
  (locale: BrowserBasedLocale | ImageLocale) =>
    new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }),
);
export const formatOneFractionNumber = (
  locale: BrowserBasedLocale | ImageLocale,
  value: number,
): string => {
  return oneFractionNumberFormatter(locale).format(value);
};

export const formatYearsRange = (years: string[]): string => {
  if (years.length === 1) return `${years.at(0)}`;
  if (years.length < 2) return "";

  const first = years.at(0);
  const last = years.at(-1);

  if (first === last) return `${first}`;

  return `${first} - ${last}`;
};
