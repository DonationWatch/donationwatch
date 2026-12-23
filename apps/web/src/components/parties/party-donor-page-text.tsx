"use client";

import type {
  ClientPartyDonorStats,
  DonorSum,
} from "@donationwatch/data/queries/get-party-donor-stats";
import type { ReactNode } from "react";

import { PartyField } from "@donationwatch/core/types/party";
import { isNotNullandNotUndefined } from "@donationwatch/core/utils/array";
import { Features, hasFeature } from "@donationwatch/core/utils/features";
import {
  formatCompactCountryCurrency,
  formatCountryCurrency,
  formatDonationDate,
  formatNumber,
} from "@donationwatch/core/utils/formatter";
import { useLocale } from "next-intl";

import { DonorLink } from "@/components/donors/donor-link";
import { FormatAnd } from "@/components/formatter";
import { usePartyDonations } from "@/components/parties/party-donations-context";
import { useRequiredCountryConfig } from "@/components/providers/country-provider";
import { Translation } from "@/components/translation";
import { useBrowserBasedLocale } from "@/hooks/use-browser-based-locale";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";

/** The intro above the donors treemap: latest-year headline and source scope summary. */
export const PartyDonorPageIntro = ({
  stats,
}: {
  stats: ClientPartyDonorStats;
}) => {
  const {
    meta: { party },
  } = usePartyDonations();
  const country = useRequiredCountryConfig();
  const t = useTranslations();
  const browserBasedLocale = useBrowserBasedLocale();
  const minYear = formatDonationDate(
    browserBasedLocale,
    stats.firstDonationDate,
    "year",
  );

  return (
    <div className="space-y-4">
      <PartyLatestYearSummary />
      <p>
        {hasFeature(country, Features.Donors)
          ? t("party.donors.summary", {
              party: party[PartyField.Short],
              minYear,
              minSum: formatCompactCountryCurrency(
                browserBasedLocale,
                country.minPublicDonationAmount,
                country,
              ),
              source: country.source.name,
            })
          : t("party.donors.summary_total", {
              party: party[PartyField.Short],
              minYear,
              source: country.source.name,
            })}
      </p>
    </div>
  );
};

/** The Q&A findings below the donors treemap. */
export const PartyDonorPageFindings = ({
  stats,
}: {
  stats: ClientPartyDonorStats;
}) => {
  const {
    meta: { party },
  } = usePartyDonations();
  const country = useRequiredCountryConfig();
  const t = useTranslations();
  const browserBasedLocale = useBrowserBasedLocale();

  const {
    sum,
    count,
    firstDonationDate,
    topDonors,
    biggestSingularDonation,
    biggestDonor,
    frequentDonor,
  } = stats;

  // Rows in countries without Features.Donors are yearly totals: no count, threshold or donor to name
  if (!hasFeature(country, Features.Donors)) {
    return (
      <FindingsList
        items={[
          {
            question: t("party.qa.sum.q", { party: party[PartyField.Short] }),
            answer: t("party.qa.sum_total.a", {
              party: party[PartyField.Short],
              sum: formatCountryCurrency(browserBasedLocale, sum, country),
              minYear: formatDonationDate(
                browserBasedLocale,
                firstDonationDate,
                "year",
              ),
            }),
          },
          {
            question: t("party.qa.who_funds_total.q", {
              party: party[PartyField.Short],
            }),
            answer: t("party.qa.who_funds_total.a", {
              party: party[PartyField.Short],
            }),
          },
        ]}
      />
    );
  }

  const faqData: Finding[] = [
    {
      question: t("party.qa.sum.q", { party: party[PartyField.Short] }),
      answer: t("party.qa.sum.a", {
        party: party[PartyField.Short],
        sum: formatCountryCurrency(browserBasedLocale, sum, country),
        count,
        formattedCount: formatNumber(browserBasedLocale, count),
        minYear: formatDonationDate(
          browserBasedLocale,
          firstDonationDate,
          "year",
        ),
        minSum: formatCompactCountryCurrency(
          browserBasedLocale,
          country.minPublicDonationAmount,
          country,
        ),
      }),
    },
    topDonors.length > 0
      ? {
          question: t("party.qa.top_donors.q", {
            party: party[PartyField.Short],
          }),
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
        }
      : undefined,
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
                date: formatDonationDate(
                  browserBasedLocale,
                  biggestSingularDonation.date,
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
                formattedCount: formatNumber(
                  browserBasedLocale,
                  frequentDonor.count,
                ),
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

  return <FindingsList items={faqData} />;
};

interface Finding {
  question: string;
  answer: ReactNode;
}

const FindingsList = ({ items }: { items: Finding[] }) => {
  const t = useTranslations();

  return (
    <section aria-label={t("faq")}>
      <dl className="space-y-2">
        {items.map((item, index) => (
          <div key={index} className="pb-3">
            <dt className="mb-2 font-medium">{item.question}</dt>
            <dd>{item.answer}</dd>
          </div>
        ))}
      </dl>
    </section>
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
const PartyLatestYearSummary = () => {
  const {
    meta: { party, unfilteredStats: stats, latestYearInProgress: inProgress },
  } = usePartyDonations();
  const country = useRequiredCountryConfig();
  const t = useTranslations();
  const browserBasedLocale = useBrowserBasedLocale();

  if (!stats?.latestYear) return null;

  const { latestYear } = stats;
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
    <p>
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
