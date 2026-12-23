"use client";

import type { BiggestDonation } from "@donationwatch/data/queries/get-year-donation-stats";

import { Features, hasFeature } from "@donationwatch/core/utils/features";
import {
  formatCompactCountryCurrency,
  formatCountryCurrency,
  formatDonationDate,
  formatNumber,
  formatYearsRange,
} from "@donationwatch/core/utils/formatter";
import { useLocale } from "next-intl";

import { DonorLink } from "@/components/donors/donor-link";
import { FormatAnd } from "@/components/formatter";
import { TextPartyLink } from "@/components/parties/text-party-link";
import { useRequiredCountryConfig } from "@/components/providers/country-provider";
import { Translation } from "@/components/translation";
import { useBrowserBasedLocale } from "@/hooks/use-browser-based-locale";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";

/**
 * Answers "how much did parties receive in {years}" with the unfiltered
 * server totals, so the headline does not change with the filters.
 */
export const YearsOverviewSummary = ({
  years,
  countryName,
  inProgress,
  partyCount,
  sum,
  count,
  biggestDonations,
}: {
  years: string[];
  countryName: string;
  // Decided on the server: the page is static and a client clock read would mismatch on hydration
  inProgress: boolean;
  partyCount: number;
  sum: number;
  count: number;
  // Empty when the country has no named donors (Features.Donors)
  biggestDonations: BiggestDonation[];
}) => {
  const country = useRequiredCountryConfig();
  const t = useTranslations("overview.detail");
  const locale = useLocale();
  const browserBasedLocale = useBrowserBasedLocale();

  if (count === 0) return null;

  return (
    <p className="mb-6">
      {t(hasFeature(country, Features.Donors) ? "lead" : "lead_total", {
        partial: String(inProgress),
        years: formatYearsRange(years),
        country: countryName,
        partyCount,
        formattedPartyCount: formatNumber(browserBasedLocale, partyCount),
        sum: formatCountryCurrency(browserBasedLocale, sum, country),
        count,
        formattedCount: formatNumber(browserBasedLocale, count),
        minimumAmount: formatCompactCountryCurrency(
          browserBasedLocale,
          country.minPublicDonationAmount,
          country,
        ),
      })}
      {biggestDonations.length > 0 ? (
        <>
          {" "}
          <Translation
            t={t}
            translationId="biggest"
            variables={{
              count: biggestDonations.length,
              donations: (
                <FormatAnd
                  locale={locale}
                  items={biggestDonations.map((donation, i) => (
                    <Translation
                      key={i}
                      t={t}
                      translationId="donation_item"
                      variables={{
                        amount: formatCountryCurrency(
                          browserBasedLocale,
                          donation.amount,
                          country,
                        ),
                        donor: <DonorLink donor={donation.donor} />,
                        party: (
                          <TextPartyLink
                            party={donation.receiver}
                            locale={locale}
                          />
                        ),
                        date: formatDonationDate(
                          browserBasedLocale,
                          donation.date,
                        ),
                      }}
                    />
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
