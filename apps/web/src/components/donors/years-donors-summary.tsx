"use client";

import type { PeriodDonorStats } from "@donationwatch/data/queries/get-period-donor-stats";

import {
  formatCompactCountryCurrency,
  formatCountryCurrency,
  formatNumber,
  formatYearsRange,
} from "@donationwatch/core/utils/formatter";
import { useLocale } from "next-intl";

import { DonorLink } from "@/components/donors/donor-link";
import { FormatAnd } from "@/components/formatter";
import { useRequiredCountryConfig } from "@/components/providers/country-provider";
import { Translation } from "@/components/translation";
import { useBrowserBasedLocale } from "@/hooks/use-browser-based-locale";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";

/**
 * Answers "who donated to parties in {years}" with the unfiltered server
 * totals, so the headline does not change with the filters.
 */
export const YearsDonorsSummary = ({
  years,
  countryName,
  inProgress,
  sum,
  count,
  donorStats,
}: {
  years: string[];
  countryName: string;
  // Decided on the server: the page is static and a client clock read would mismatch on hydration
  inProgress: boolean;
  sum: number;
  count: number;
  // Only single years and legislative periods have precomputed donor stats
  donorStats?: PeriodDonorStats;
}) => {
  const country = useRequiredCountryConfig();
  const t = useTranslations("donors.detail");
  const locale = useLocale();
  const browserBasedLocale = useBrowserBasedLocale();

  if (count === 0) return null;

  return (
    <p className="mb-6">
      {t("lead", {
        partial: String(inProgress),
        years: formatYearsRange(years),
        country: countryName,
        sum: formatCountryCurrency(browserBasedLocale, sum, country),
        count,
        formattedCount: formatNumber(browserBasedLocale, count),
        minimumAmount: formatCompactCountryCurrency(
          browserBasedLocale,
          country.minPublicDonationAmount,
          country,
        ),
      })}
      {donorStats ? (
        <>
          {" "}
          {t("lead_donors", {
            donorCount: donorStats.donorCount,
            formattedDonorCount: formatNumber(
              browserBasedLocale,
              donorStats.donorCount,
            ),
          })}{" "}
          <Translation
            t={t}
            translationId="lead_top_donors"
            variables={{
              count: donorStats.topDonors.length,
              donors: (
                <FormatAnd
                  locale={locale}
                  items={donorStats.topDonors.map((donor) => (
                    <span key={donor.name}>
                      <DonorLink donor={donor.name} /> (
                      {formatCountryCurrency(
                        browserBasedLocale,
                        donor.sum,
                        country,
                      )}
                      )
                    </span>
                  ))}
                />
              ),
            }}
          />
        </>
      ) : null}
    </p>
  );
};
