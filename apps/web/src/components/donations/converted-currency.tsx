"use client";

import type { Currency } from "@donationwatch/core/types/country";

import {
  formatCompactCurrency,
  formatCurrency,
} from "@donationwatch/core/utils/formatter";

import { useBrowserBasedLocale } from "@/hooks/use-browser-based-locale";

interface ConvertedCurrencyProps {
  valueInEur: number;
  originalValue: number;
  originalCurrency: Currency;
}

export const ConvertedCurrency = ({
  valueInEur,
  originalValue,
  originalCurrency,
}: ConvertedCurrencyProps) => {
  const browserBasedLocale = useBrowserBasedLocale();
  const title =
    originalCurrency !== "EUR"
      ? formatCurrency(browserBasedLocale, originalValue, originalCurrency)
      : undefined;

  return (
    <span title={title}>
      {formatCurrency(browserBasedLocale, valueInEur, "EUR")}
    </span>
  );
};

export const CompactConvertedCurrency = ({
  valueInEur,
  originalValue,
  originalCurrency,
}: ConvertedCurrencyProps) => {
  const browserBasedLocale = useBrowserBasedLocale();
  const exactEur = formatCurrency(browserBasedLocale, valueInEur, "EUR");
  const title =
    originalCurrency !== "EUR"
      ? `${exactEur} (${formatCurrency(browserBasedLocale, originalValue, originalCurrency)})`
      : exactEur;

  return (
    <span title={title}>
      {formatCompactCurrency(browserBasedLocale, valueInEur, "EUR")}
    </span>
  );
};
