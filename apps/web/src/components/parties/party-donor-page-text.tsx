"use client";
import type { Donation } from "@donationwatch/core/types/donation";
import type { Party } from "@donationwatch/core/types/party";
import type {
  DonorSum,
  PartyDonorStats,
} from "@donationwatch/data/queries/get-party-donor-stats";
import type { ReactNode } from "react";

import { PartyField } from "@donationwatch/core/types/party";
import { isNotNullandNotUndefined } from "@donationwatch/core/utils/array";
import { Features, hasFeature } from "@donationwatch/core/utils/features";
import {
  formatCompactCountryCurrency,
  formatCountryCurrency,
  formatDate,
  formatNumber,
  formatYear,
} from "@donationwatch/core/utils/formatter";
import { computePartyDonorStats } from "@donationwatch/data/queries/get-party-donor-stats";
import { useLocale } from "next-intl";

import { DonorLink } from "@/components/donors/donor-link";
import { FormatAnd } from "@/components/formatter";
import { ArticleSectionTitle } from "@/components/layout/article";
import { useRequiredCountryConfig } from "@/components/providers/country-provider";
import { Translation } from "@/components/translation";
import { useBrowserBasedLocale } from "@/hooks/use-browser-based-locale";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";

export const PartyDonorPageText = ({
  party,
  donations: data,
  ssrStats,
  latestYearInProgress,
  chart,
}: {
  party: Party;
  donations: Donation[];
  ssrStats?: PartyDonorStats | null;
  latestYearInProgress: boolean;
  chart?: ReactNode;
}) => {
  const country = useRequiredCountryConfig();
  const t = useTranslations();
  const browserBasedLocale = useBrowserBasedLocale();

  const stats =
    data.length > 0
      ? computePartyDonorStats(party[PartyField.Id], data)
      : (ssrStats ?? null);

  if (!stats) return null;

  const {
    sum,
    count,
    firstDonationDate,
    topDonors,
    biggestSingularDonation,
    biggestDonor,
    frequentDonor,
  } = stats;

  const faqData: {
    question: string;
    answer: ReactNode;
  }[] = [
    {
      question: t("party.qa.sum.q", { party: party[PartyField.Short] }),
      answer: t("party.qa.sum.a", {
        party: party[PartyField.Short],
        sum: formatCountryCurrency(browserBasedLocale, sum, country),
        count,
        minYear: formatYear(browserBasedLocale, new Date(firstDonationDate)),
        minSum: formatCompactCountryCurrency(
          browserBasedLocale,
          country.minPublicDonationAmount,
          country,
        ),
      }),
    },
    {
      question: t("party.qa.top_donors.q", { party: party[PartyField.Short] }),
      answer: (
        <Translation
          t={t}
          translationId={"party.qa.top_donors.a"}
          variables={{
            party: party[PartyField.Short],
            donors: <DonorSumList donors={topDonors} />,
          }}
        />
      ),
    },
    biggestSingularDonation
      ? {
          question: t("party.qa.largest_singular.q", {
            party: party[PartyField.Short],
          }),
          answer: (
            <Translation
              t={t}
              translationId={"party.qa.largest_singular.a"}
              variables={{
                amount: formatCountryCurrency(
                  browserBasedLocale,
                  biggestSingularDonation.amount,
                  country,
                ),
                donor: <DonorLink donor={biggestSingularDonation.donor} />,
                date: formatDate(
                  browserBasedLocale,
                  new Date(biggestSingularDonation.date),
                ),
              }}
            />
          ),
        }
      : undefined,
    biggestDonor
      ? {
          question: t("party.qa.biggest_overall.q", {
            party: party[PartyField.Short],
          }),
          answer: (
            <Translation
              t={t}
              translationId={"party.qa.biggest_overall.a"}
              variables={{
                party: party[PartyField.Short],
                donor: <DonorLink donor={biggestDonor.name} />,
                sum: formatCountryCurrency(
                  browserBasedLocale,
                  biggestDonor.sum,
                  country,
                ),
              }}
            />
          ),
        }
      : undefined,
    frequentDonor
      ? {
          question: t("party.qa.frequent_donor.q", {
            party: party[PartyField.Short],
          }),
          answer: (
            <Translation
              t={t}
              translationId={"party.qa.frequent_donor.a"}
              variables={{
                party: party[PartyField.Short],
                donor: <DonorLink donor={frequentDonor.name} />,
                count: frequentDonor.count,
                sum: formatCountryCurrency(
                  browserBasedLocale,
                  frequentDonor.sum,
                  country,
                ),
              }}
            />
          ),
        }
      : undefined,
  ].filter(isNotNullandNotUndefined);

  return (
    <>
      <ArticleSectionTitle
        id={"sec-party-donors"}
        title={t("party.donors.title", { party: party[PartyField.Short] })}
      />
      {ssrStats ? (
        <PartyLatestYearSummary
          party={party}
          stats={ssrStats}
          inProgress={latestYearInProgress}
        />
      ) : null}
      <p className="mb-6">
        {t("party.donors.summary", {
          party: party[PartyField.Short],
          minYear: formatYear(browserBasedLocale, new Date(firstDonationDate)),
          minSum: formatCompactCountryCurrency(
            browserBasedLocale,
            country.minPublicDonationAmount,
            country,
          ),
          source: country.source.name,
        })}
      </p>
      {chart ? <div className="mb-6">{chart}</div> : null}
      <section aria-label={t("faq")}>
        <dl className="space-y-2">
          {faqData.map((item, index) => (
            <div key={index} className="pb-3">
              <dt className="mb-2 font-medium">{item.question}</dt>
              <dd>{item.answer}</dd>
            </div>
          ))}
        </dl>
      </section>
    </>
  );
};

const DonorSumList = ({ donors }: { donors: DonorSum[] }) => {
  const country = useRequiredCountryConfig();
  const locale = useLocale();
  const browserBasedLocale = useBrowserBasedLocale();

  return (
    <FormatAnd
      locale={locale}
      items={donors.map((d, i) => (
        <span key={i}>
          <DonorLink donor={d.name} /> (
          {formatCountryCurrency(browserBasedLocale, d.sum, country)})
        </span>
      ))}
    />
  );
};

/**
 * Answers "who funds {party}" for the latest year with donations. Uses the
 * unfiltered server stats so the headline does not change with the filters.
 */
const PartyLatestYearSummary = ({
  party,
  stats,
  inProgress,
}: {
  party: Party;
  stats: PartyDonorStats;
  inProgress: boolean;
}) => {
  const country = useRequiredCountryConfig();
  const t = useTranslations();
  const browserBasedLocale = useBrowserBasedLocale();
  const { latestYear } = stats;

  if (!latestYear) return null;

  const partyName = party[PartyField.Short];
  const firstYear = stats.firstDonationDate.slice(0, 4);
  const formattedYearSum = formatCountryCurrency(
    browserBasedLocale,
    latestYear.sum,
    country,
  );
  // Rows in countries without Features.Donors are per-year aggregates, not individual donations or named donors
  const hasNamedDonors = hasFeature(country, Features.Donors);
  const showDonors = hasNamedDonors && latestYear.topDonors.length > 0;

  return (
    <p className="mb-4">
      {hasNamedDonors
        ? t("party.donors.latest_year", {
            partial: String(inProgress),
            year: latestYear.year,
            party: partyName,
            sum: formattedYearSum,
            count: latestYear.count,
            formattedCount: formatNumber(browserBasedLocale, latestYear.count),
          })
        : t("party.donors.latest_year_total", {
            partial: String(inProgress),
            year: latestYear.year,
            party: partyName,
            sum: formattedYearSum,
          })}
      {showDonors ? (
        <>
          {" "}
          <Translation
            t={t}
            translationId={"party.donors.latest_year_donors"}
            variables={{
              partial: String(inProgress),
              count: latestYear.topDonors.length,
              year: latestYear.year,
              donors: <DonorSumList donors={latestYear.topDonors} />,
            }}
          />
        </>
      ) : null}
      {latestYear.year !== firstYear ? (
        <>
          {" "}
          {t("party.donors.all_time_total", {
            firstYear,
            party: partyName,
            sum: formatCountryCurrency(browserBasedLocale, stats.sum, country),
          })}
        </>
      ) : null}
    </p>
  );
};
