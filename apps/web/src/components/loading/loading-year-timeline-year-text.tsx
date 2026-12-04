"use client";

import type { Donation } from "@donationwatch/core/types/donation";
import type { Party } from "@donationwatch/core/types/party";

import { DonationField } from "@donationwatch/core/types/donation";
import { PartyField } from "@donationwatch/core/types/party";
import { donationYear } from "@donationwatch/core/utils/date";
import {
  formatCountryCurrency,
  formatPercentFormat,
} from "@donationwatch/core/utils/formatter";

import { useRequiredCountryConfig } from "@/components/providers/country-provider";
import { useBrowserBasedLocale } from "@/hooks/use-browser-based-locale";

export const YearTimelineYearText = ({
  parties,
  years,
  donations,
}: {
  parties: Party[];
  years: string[];
  donations: Donation[];
}) => {
  const country = useRequiredCountryConfig();
  const browserBasedLocale = useBrowserBasedLocale();

  const partiesSet = new Set<string>(parties.map((p) => p[PartyField.Id]));

  let total = 0;
  const perYearSums: Record<string, number> = {};

  donations.forEach((donation) => {
    if (!partiesSet.has(donation[DonationField.Receiver])) return;

    const year = donationYear(donation);
    if (!years.includes(year)) return;

    total += donation[DonationField.Amount];
    perYearSums[year] ??= 0;
    perYearSums[year] += donation[DonationField.Amount];
  });

  const sortedEntries = Object.entries(perYearSums).toSorted(([a], [b]) =>
    a.localeCompare(b),
  );

  if (sortedEntries.length === 0) return null;

  return (
    <ul className="mx-2 py-2 text-sm *:py-1">
      {sortedEntries.map(([year, yearSum]) => (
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
                "hidden w-14 text-right text-gray-500 lg:inline-block dark:text-gray-400"
              }
            >
              ({formatPercentFormat(browserBasedLocale, yearSum / total)})
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
};
