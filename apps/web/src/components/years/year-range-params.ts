import { parseAsString, useQueryState } from "nuqs";
import { useMemo } from "react";

import { useRequiredCountryConfig } from "@/components/providers/country-provider";

export interface YearRange {
  from: string;
  to: string;
}

/** The country's years from `fromYear` to `toYear`. */
export const useSelectedYears = (fromYear: string, toYear: string) => {
  const { years } = useRequiredCountryConfig();
  // String comparison works for "YYYY" format
  return useMemo(
    () => years.filter((year) => year >= fromYear && year <= toYear),
    [years, fromYear, toYear],
  );
};

/**
 * The selected year range of a tool, kept in the `from` and `to` URL params.
 * Reads search params, so render it inside `<Suspense>`.
 */
export const useYearRangeParams = (defaultRange: YearRange) => {
  const { years } = useRequiredCountryConfig();
  const [fromParam, setFromYear] = useQueryState(
    "from",
    parseAsString.withDefault(defaultRange.from),
  );
  const [toParam, setToYear] = useQueryState(
    "to",
    parseAsString.withDefault(defaultRange.to),
  );
  // Fall back to the full range when a param is not one of the country's years
  const from = years.includes(fromParam) ? fromParam : years[0];
  const to = years.includes(toParam) ? toParam : years[years.length - 1];
  const [fromYear, toYear] = from <= to ? [from, to] : [to, from];
  const selectedYears = useSelectedYears(fromYear, toYear);

  return { fromYear, toYear, selectedYears, setFromYear, setToYear };
};
