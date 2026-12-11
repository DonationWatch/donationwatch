"use client";

import type { ReactNode } from "react";

import { parseAsString, parseAsStringLiteral, useQueryState } from "nuqs";
import { createContext, use, useMemo } from "react";

import { useRequiredCountryConfig } from "@/components/providers/country-provider";
import { defaultYearRange } from "@/components/years/year-range-selector";

export const GROUP_BY_OPTIONS = ["donor", "receiver"] as const;
export type RacingBarsGroupBy = (typeof GROUP_BY_OPTIONS)[number];

/** Animation durations in milliseconds. */
export const DURATION_OPTIONS = ["10000", "30000", "60000"] as const;
export type RacingBarsDuration = (typeof DURATION_OPTIONS)[number];

export interface RacingBarsParamsContextValue {
  state: {
    fromYear: string;
    toYear: string;
    /** The country's years from `fromYear` to `toYear`. */
    selectedYears: string[];
    groupBy: RacingBarsGroupBy;
    duration: RacingBarsDuration;
  };
  actions: {
    setFromYear: (year: string) => void;
    setToYear: (year: string) => void;
    setGroupBy: (groupBy: RacingBarsGroupBy) => void;
    setDuration: (duration: RacingBarsDuration) => void;
  };
}

const RacingBarsParamsContext =
  createContext<RacingBarsParamsContextValue | null>(null);

/** Reads the bar chart race selection from a RacingBars*ParamsProvider. */
export const useRacingBarsParams = (): RacingBarsParamsContextValue => {
  const ctx = use(RacingBarsParamsContext);
  if (!ctx) {
    throw new Error(
      "useRacingBarsParams must be used within a RacingBars*ParamsProvider",
    );
  }
  return ctx;
};

const useSelectedYears = (fromYear: string, toYear: string) => {
  const { years } = useRequiredCountryConfig();
  // String comparison works for "YYYY" format
  return useMemo(
    () => years.filter((year) => year >= fromYear && year <= toYear),
    [years, fromYear, toYear],
  );
};

/** Keeps the selection in the URL. Reads search params, so render it inside `<Suspense>`. */
export const RacingBarsUrlParamsProvider = ({
  children,
}: {
  children: ReactNode;
}) => {
  const countryConfig = useRequiredCountryConfig();
  const defaultRange = defaultYearRange(countryConfig);

  const [fromYearParam, setFromYear] = useQueryState(
    "from",
    parseAsString.withDefault(defaultRange.from),
  );
  const [toYearParam, setToYear] = useQueryState(
    "to",
    parseAsString.withDefault(defaultRange.to),
  );
  const [groupBy, setGroupBy] = useQueryState(
    "groupBy",
    parseAsStringLiteral(GROUP_BY_OPTIONS).withDefault("donor"),
  );
  const [duration, setDuration] = useQueryState(
    "duration",
    parseAsStringLiteral(DURATION_OPTIONS).withDefault(DURATION_OPTIONS[0]),
  );

  // Fall back to the full range when a param is not one of the country's years
  const fromYear = countryConfig.years.includes(fromYearParam)
    ? fromYearParam
    : countryConfig.years[0];
  const toYear = countryConfig.years.includes(toYearParam)
    ? toYearParam
    : countryConfig.years[countryConfig.years.length - 1];
  const selectedYears = useSelectedYears(fromYear, toYear);

  const value = useMemo<RacingBarsParamsContextValue>(
    () => ({
      state: { fromYear, toYear, selectedYears, groupBy, duration },
      actions: {
        setFromYear: (year) => void setFromYear(year),
        setToYear: (year) => void setToYear(year),
        setGroupBy: (next) => void setGroupBy(next),
        setDuration: (next) => void setDuration(next),
      },
    }),
    [
      fromYear,
      toYear,
      selectedYears,
      groupBy,
      duration,
      setFromYear,
      setToYear,
      setGroupBy,
      setDuration,
    ],
  );

  return (
    <RacingBarsParamsContext value={value}>{children}</RacingBarsParamsContext>
  );
};

const inert = () => {};
const INERT_ACTIONS: RacingBarsParamsContextValue["actions"] = {
  setFromYear: inert,
  setToYear: inert,
  setGroupBy: inert,
  setDuration: inert,
};

/**
 * Holds the default selection with inert actions: the server HTML and the
 * Suspense fallback before the URL can be read.
 */
export const RacingBarsDefaultParamsProvider = ({
  children,
}: {
  children: ReactNode;
}) => {
  const countryConfig = useRequiredCountryConfig();
  const { from, to } = defaultYearRange(countryConfig);
  const selectedYears = useSelectedYears(from, to);

  const value = useMemo<RacingBarsParamsContextValue>(
    () => ({
      state: {
        fromYear: from,
        toYear: to,
        selectedYears,
        groupBy: "donor",
        duration: DURATION_OPTIONS[0],
      },
      actions: INERT_ACTIONS,
    }),
    [from, to, selectedYears],
  );

  return (
    <RacingBarsParamsContext value={value}>{children}</RacingBarsParamsContext>
  );
};
