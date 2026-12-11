"use client";
import type { YearsDonorHighlights } from "@donationwatch/data/queries/years-donor-highlights";

import {
  formatAnd,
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

/** The donor facts below the years donors lead, from precomputed or client-derived highlights. */
export const YearsDonorPageText = ({
  years,
  highlights,
}: {
  years: string[];
  highlights: YearsDonorHighlights;
}) => {
  const country = useRequiredCountryConfig();
  const t = useTranslations();
  const locale = useLocale();
  const browserBasedLocale = useBrowserBasedLocale();
  const {
    donorCount,
    topDonors,
    biggestDonor,
    mostDonations,
    mostUniqueParties,
  } = highlights;

  return (
    <>
      <p className="mb-6">
        {t("donors.detail.unique_donors", {
          years: formatAnd(browserBasedLocale, years),
          count: donorCount,
          formattedCount: formatNumber(browserBasedLocale, donorCount),
        })}
      </p>

      {topDonors.length > 0 ? (
        <p className="mb-6">
          <Translation
            t={t}
            translationId={"donors.detail.top_3"}
            variables={{
              count: topDonors.length,
              formattedCount: formatNumber(
                browserBasedLocale,
                topDonors.length,
              ),
              years: formatYearsRange(years),
              donors: (
                <FormatAnd
                  locale={locale}
                  items={topDonors.map((d, i) => (
                    <span key={i}>
                      <DonorLink donor={d.donor} /> (
                      {formatCountryCurrency(
                        browserBasedLocale,
                        d.amount,
                        country,
                      )}
                      )
                    </span>
                  ))}
                />
              ),
            }}
          />
        </p>
      ) : null}

      {biggestDonor ? (
        <p className="mb-6">
          <Translation
            t={t}
            translationId={"donors.detail.biggest_donor"}
            variables={{
              amount: formatCountryCurrency(
                browserBasedLocale,
                biggestDonor.amount,
                country,
              ),
              donor: <DonorLink donor={biggestDonor.donor} />,
            }}
          />
        </p>
      ) : null}
      {mostDonations ? (
        <p className="mb-6">
          <Translation
            t={t}
            translationId={"donors.detail.most_donations"}
            variables={{
              count: mostDonations.count,
              formattedCount: formatNumber(
                browserBasedLocale,
                mostDonations.count,
              ),
              sum: formatCountryCurrency(
                browserBasedLocale,
                mostDonations.sum,
                country,
              ),
              donor: <DonorLink donor={mostDonations.donor} />,
            }}
          />
        </p>
      ) : null}

      {mostUniqueParties ? (
        <p>
          <Translation
            t={t}
            translationId={"donors.detail.most_unique_parties"}
            variables={{
              count: mostUniqueParties.count,
              formattedCount: formatNumber(
                browserBasedLocale,
                mostUniqueParties.count,
              ),
              sum: formatCountryCurrency(
                browserBasedLocale,
                mostUniqueParties.sum,
                country,
              ),
              donor: <DonorLink donor={mostUniqueParties.donor} />,
            }}
          />
        </p>
      ) : null}
    </>
  );
};
