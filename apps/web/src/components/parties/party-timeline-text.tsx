"use client";

import {
  formatCountryCurrency,
  formatPercentFormat,
} from "@donationwatch/core/utils/formatter";

import { useRequiredCountryConfig } from "@/components/providers/country-provider";
import { useBrowserBasedLocale } from "@/hooks/use-browser-based-locale";

/** A party's donation total per year, with each year's share of all years. */
export const PartyTimelineText = ({
  yearSums,
}: {
  yearSums: Record<string, number>;
}) => {
  const country = useRequiredCountryConfig();
  const browserBasedLocale = useBrowserBasedLocale();
  const sum = Object.values(yearSums).reduce((acc, value) => acc + value, 0);

  return (
    <ul className="mx-2 py-2 text-sm *:py-1">
      {Object.entries(yearSums).map(([year, yearSum]) => {
        return (
          <li
            key={year}
            className="flex w-full items-center justify-between text-sm font-semibold"
          >
            <span>{year}</span>
            <span className="tabular-nums">
              <span>
                {formatCountryCurrency(browserBasedLocale, yearSum, country)}
              </span>{" "}
              <span
                className={
                  "text-muted-foreground hidden w-14 text-right lg:inline-block"
                }
              >
                ({formatPercentFormat(browserBasedLocale, yearSum / sum)})
              </span>
            </span>
          </li>
        );
      })}
    </ul>
  );
};
