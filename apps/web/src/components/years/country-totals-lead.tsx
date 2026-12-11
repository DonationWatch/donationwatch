"use client";

import type { CountryDonationTotals } from "@donationwatch/data/queries/get-country-donation-totals";

import {
  formatCompactCountryCurrency,
  formatCountryCurrency,
  formatNumber,
} from "@donationwatch/core/utils/formatter";

import { useRequiredCountryConfig } from "@/components/providers/country-provider";
import { useBrowserBasedLocale } from "@/hooks/use-browser-based-locale";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";

/**
 * Answers "how much have parties in {country} received" with the totals of
 * every year the country's data holds.
 */
export const CountryTotalsLead = ({
  referencingCountryName,
  totals: { sum, count, firstYear },
}: {
  // The `ref_countries` form, which reads right after "in" ("in der Schweiz")
  referencingCountryName: string;
  totals: CountryDonationTotals;
}) => {
  const country = useRequiredCountryConfig();
  const t = useTranslations("home.hero");
  const browserBasedLocale = useBrowserBasedLocale();

  if (count === 0 || firstYear === undefined) return null;

  return (
    <p className="mb-6 max-w-prose">
      {t("lead", {
        firstYear,
        country: referencingCountryName,
        sum: formatCountryCurrency(browserBasedLocale, sum, country),
        count,
        formattedCount: formatNumber(browserBasedLocale, count),
        minimumAmount: formatCompactCountryCurrency(
          browserBasedLocale,
          country.minPublicDonationAmount,
          country,
        ),
      })}
    </p>
  );
};
