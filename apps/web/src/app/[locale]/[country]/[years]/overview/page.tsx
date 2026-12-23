import type { TrackedCountry } from "@donationwatch/core/types/country";
import type { ReceiverId } from "@donationwatch/core/types/donation";
import type { ConstLocale } from "@donationwatch/core/utils/locales";
import type { Metadata } from "next";

import { PartyField } from "@donationwatch/core/types/party";
import { getCountryName } from "@donationwatch/core/utils/countries";
import { isYearInProgress } from "@donationwatch/core/utils/date";
import { getDonorName } from "@donationwatch/core/utils/donor";
import { findElectionForYears } from "@donationwatch/core/utils/election-results";
import { Features, hasFeature } from "@donationwatch/core/utils/features";
import {
  formatCompactCountryCurrency,
  formatNumber,
  formatYearsRange,
} from "@donationwatch/core/utils/formatter";
import { hasYearSums } from "@donationwatch/core/utils/party";
import { deserializeYears } from "@donationwatch/core/utils/serializers";
import {
  isValidCountry,
  isValidLocale,
  isValidMetadataLocale,
} from "@donationwatch/core/utils/validate";
import { getParty, getPartiesSync } from "@donationwatch/data/config/parties";
import { getPartyYearStatsByYear } from "@donationwatch/data/loader/party-year-stats";
import { getYearDonationStats } from "@donationwatch/data/loader/year-donation-stats";
import { getCountryElectionResults } from "@donationwatch/data/queries/election-results";
import { getCountryConfig } from "@donationwatch/data/queries/get-country-config";
import { getPartiesByYears } from "@donationwatch/data/queries/get-parties-by-years";
import { getBiggestDonationsInYears } from "@donationwatch/data/queries/get-year-donation-stats";
import {
  getPartiesSum,
  type PartySum,
} from "@donationwatch/data/queries/years-overview-stats";
import { cardVariants } from "@donationwatch/ui/components/card";
import { cn } from "@donationwatch/ui/lib/utils";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { cache } from "react";

import { DonationYearScatterPlotLoading } from "@/components/charts/donation-year-scatter-plot";
import { DynamicStackedPartyDonations } from "@/components/charts/dynamic-stacked-party-line";
import {
  RouteDonationsAlert,
  RouteDonationsGate,
  RouteDonationsReady,
  YearsRouteDonationsProvider,
} from "@/components/donations/route-donations-context";
import {
  Article,
  ArticleHeader,
  ArticleLead,
  ArticleSectionColumn,
  ArticleSectionOneColumns,
  ArticleSectionTitle,
  ArticleSectionWrapper,
  ArticleTitle,
} from "@/components/layout/article";
import { FilteredYearsCard } from "@/components/years/filtered-years-header";
import { YearsOverviewSummary } from "@/components/years/years-overview-summary";
import {
  fitMetaDescription,
  generateAlternates,
  isCanonicalYearRange,
} from "@/utils/meta";
import { notFoundMetadata } from "@/utils/not-found-metadata";

import {
  YearsOverviewElectionResults,
  YearsOverviewScatterPlot,
  YearsOverviewStats,
} from "./_components/years-overview-widgets";

/** Parties that received at least one donation in the selected years. */
const withDonations = (sums: PartySum[]) =>
  sums.filter(([, partySum]) => partySum.count > 0);

const loadYearOverviewData = cache(
  async (country: TrackedCountry, yearsParam: string) => {
    const years = deserializeYears(yearsParam);
    const [countryConfig, partyYearSums] = await Promise.all([
      getCountryConfig(country),
      getPartyYearStatsByYear(country),
    ]);
    const parties = getPartiesByYears(years, getPartiesSync(countryConfig.id));
    const { sum, count, sums } = getPartiesSum(
      countryConfig,
      partyYearSums,
      parties,
      years,
    );
    const biggestDonations =
      count > 0 && hasFeature(countryConfig, Features.Donors)
        ? getBiggestDonationsInYears(await getYearDonationStats(country), years)
        : [];
    const electionResults = hasFeature(countryConfig, Features.ElectionResults)
      ? await getCountryElectionResults(countryConfig.id)
      : undefined;
    const election = findElectionForYears(electionResults, years);

    return {
      years,
      countryConfig,
      partyYearSums,
      parties,
      sum,
      count,
      sums,
      biggestDonations,
      electionResults,
      election,
    };
  },
);

export async function generateMetadata(
  props: PageProps<"/[locale]/[country]/[years]/overview">,
): Promise<Metadata> {
  const params = await props.params;

  if (!isValidMetadataLocale(params.locale)) return notFoundMetadata;
  if (!isValidCountry(params.country)) return notFoundMetadata;
  setRequestLocale(params.locale);

  const { locale, country } = params;
  const years = params.years;

  const [tCommon, tCountries, tPageTitle, overviewData] = await Promise.all([
    getTranslations({ locale, namespace: "common" }),
    getTranslations({ locale, namespace: "countries" }),
    getTranslations({ locale, namespace: "page_title" }),
    loadYearOverviewData(country, years),
  ]);

  const {
    years: deserializedYears,
    countryConfig,
    sum,
    count,
    sums,
    biggestDonations,
  } = overviewData;
  const countryName = getCountryName(countryConfig, tCountries);
  const yearRange = formatYearsRange(deserializedYears);
  const fundedParties = withDonations(sums);
  const formatAmount = (amount: number) =>
    formatCompactCountryCurrency(locale, amount, countryConfig);

  const baseDescription = tPageTitle(
    hasFeature(countryConfig, Features.Donors)
      ? "years.description"
      : "years.description_total",
    {
      partial: String(isYearInProgress(deserializedYears)),
      year: yearRange,
      country: countryName,
      parties: fundedParties.length,
      formattedParties: formatNumber(locale, fundedParties.length),
      sum: formatAmount(sum),
      count,
      formattedCount: formatNumber(locale, count),
      minAmount: formatAmount(countryConfig.minPublicDonationAmount),
    },
  );

  const partyName = (partyId: ReceiverId) =>
    getParty(countryConfig.id, partyId)[PartyField.Short];
  const [largestDonation] = biggestDonations;
  const largestDonationSentences = largestDonation
    ? [
        tPageTitle("years.largest_donation", {
          amount: formatAmount(largestDonation.amount),
          donor: getDonorName(largestDonation.donor, tCommon),
          party: partyName(largestDonation.receiver),
        }),
      ]
    : [];
  // Three top recipients, then two, then one
  const topPartiesSentences = [3, 2, 1]
    .filter((n) => n <= fundedParties.length)
    .map((n) =>
      tPageTitle("years.top_parties", {
        parties: fundedParties
          .slice(0, n)
          .map(
            ([partyId, partySum]) =>
              `${partyName(partyId)} (${formatAmount(partySum.sum)})`,
          )
          .join(", "),
      }),
    );
  // Top recipients first: most overview queries ask which parties received how much
  const description = fitMetaDescription(baseDescription, [
    topPartiesSentences,
    largestDonationSentences,
  ]);

  return {
    title: tPageTitle("years.overview", {
      year: yearRange,
      country: countryName,
    }),
    description,
    alternates: generateAlternates(`${country}/${years}/overview`),
    ...(!isCanonicalYearRange(deserializedYears, countryConfig)
      ? {
          robots: {
            index: false,
            follow: true,
          },
        }
      : {}),
  };
}

export default async function OverviewPage(props: {
  params: Promise<{
    locale: ConstLocale;
    years: string;
    country: TrackedCountry;
  }>;
}) {
  const params = await props.params;

  if (!isValidLocale(params.locale)) return notFound();
  if (!isValidCountry(params.country)) return notFound();
  setRequestLocale(params.locale);

  const { locale } = params;
  const [t, tCountries, overviewData] = await Promise.all([
    getTranslations({ locale }),
    getTranslations({ locale, namespace: "countries" }),
    loadYearOverviewData(params.country, params.years),
  ]);
  const {
    years,
    countryConfig,
    partyYearSums,
    parties,
    sum,
    count,
    sums,
    biggestDonations,
    electionResults,
    election,
  } = overviewData;

  if (!hasYearSums(partyYearSums, years)) {
    const lastYearWithData = Object.entries(partyYearSums)
      .toReversed()
      .find(([, sums]) => Object.keys(sums).length > 0);

    return (
      <div className="grow">
        <Article>
          <ArticleHeader className="mt-0">
            <ArticleTitle>{t("years.no_data.title")}</ArticleTitle>
            <ArticleLead>
              <p>
                {t("years.no_data.summary", {
                  year: formatYearsRange(years),
                })}
                {lastYearWithData
                  ? " " +
                    t("years.no_data.last_year", {
                      year: lastYearWithData[0],
                    })
                  : null}
              </p>
            </ArticleLead>
          </ArticleHeader>
          {lastYearWithData ? (
            <FilteredYearsCard
              className={cn(cardVariants({ variant: "action" }), "mt-8")}
              idPrefix="list-"
              locale={locale}
              years={[lastYearWithData[0]]}
              partySums={partyYearSums}
            >
              <div className="h-2.5">
                <DynamicStackedPartyDonations
                  years={[lastYearWithData[0]]}
                  partyYearsSums={partyYearSums}
                />
              </div>
            </FilteredYearsCard>
          ) : null}
        </Article>
      </div>
    );
  }

  const countryName = getCountryName(countryConfig, tCountries);
  const yearsRange = formatYearsRange(years);
  const fundedPartyCount = withDonations(sums).length;
  const scatterTitle = t("overview.scatter.title");
  const hasNamedDonors = hasFeature(countryConfig, Features.Donors);
  const scatterSubtitle = t(
    hasNamedDonors
      ? "overview.scatter.subtitle"
      : "overview.scatter.subtitle_total",
    {
      country: countryName,
      years: yearsRange,
    },
  );

  // Every state keeps the h1 and the server-rendered summary: neither depends
  // on the filters or the client data.
  const sectionLead = (
    <>
      <ArticleSectionTitle
        as={"h1"}
        id={"sec-years-overview"}
        title={t("overview.detail.title", {
          country: countryName,
          years: yearsRange,
        })}
        tocTitle={t("overview.detail.toc_title")}
      />
      <YearsOverviewSummary
        years={years}
        countryName={countryName}
        inProgress={isYearInProgress(years)}
        partyCount={fundedPartyCount}
        sum={sum}
        count={count}
        biggestDonations={biggestDonations}
      />
    </>
  );

  return (
    <Article>
      <YearsRouteDonationsProvider years={years}>
        <RouteDonationsGate
          fallback={
            <ArticleSectionWrapper id={"sec-years-overview"}>
              <ArticleSectionOneColumns>
                <ArticleSectionColumn>
                  {sectionLead}
                  <RouteDonationsAlert className="mb-6" />
                </ArticleSectionColumn>
              </ArticleSectionOneColumns>
            </ArticleSectionWrapper>
          }
        >
          <ArticleSectionWrapper id={"sec-years-overview"}>
            <ArticleSectionOneColumns>
              <ArticleSectionColumn>
                {sectionLead}
                <YearsOverviewStats
                  parties={parties}
                  ssrStats={{ sum, sums }}
                />
              </ArticleSectionColumn>
            </ArticleSectionOneColumns>
          </ArticleSectionWrapper>

          {election && electionResults ? (
            <YearsOverviewElectionResults
              parties={parties}
              ssrStats={{ sum, sums }}
              election={election}
              source={electionResults.source}
            />
          ) : null}

          {count > 0 ? (
            <ArticleSectionWrapper id={"sec-scatter"}>
              <ArticleSectionOneColumns>
                <ArticleSectionColumn>
                  <ArticleSectionTitle
                    as={"h2"}
                    id={"sec-scatter"}
                    title={scatterTitle}
                  />
                  {hasNamedDonors ? (
                    <p className="mb-6">{t("overview.scatter.summary")}</p>
                  ) : null}
                  <RouteDonationsReady
                    fallback={
                      <DonationYearScatterPlotLoading
                        partyCount={fundedPartyCount}
                        title={scatterTitle}
                        subtitle={scatterSubtitle}
                        years={years}
                      />
                    }
                  >
                    <YearsOverviewScatterPlot
                      title={scatterTitle}
                      subtitle={scatterSubtitle}
                    />
                  </RouteDonationsReady>
                </ArticleSectionColumn>
              </ArticleSectionOneColumns>
            </ArticleSectionWrapper>
          ) : null}
        </RouteDonationsGate>
      </YearsRouteDonationsProvider>
    </Article>
  );
}
