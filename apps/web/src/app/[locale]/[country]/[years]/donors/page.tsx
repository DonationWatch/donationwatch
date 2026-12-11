import type { TrackedCountry } from "@donationwatch/core/types/country";
import type { Metadata } from "next";

import { getCountryName } from "@donationwatch/core/utils/countries";
import { isYearInProgress } from "@donationwatch/core/utils/date";
import { getDonorName } from "@donationwatch/core/utils/donor";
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
import { getPartiesSync } from "@donationwatch/data/config/parties";
import { getPartyYearStatsByYear } from "@donationwatch/data/loader/party-year-stats";
import { getCountryPeriodDonorStats } from "@donationwatch/data/loader/period-donor-stats";
import { getCountryDonorInterests } from "@donationwatch/data/queries/categorized-donors";
import { getCountryConfig } from "@donationwatch/data/queries/get-country-config";
import { getPartiesByYears } from "@donationwatch/data/queries/get-parties-by-years";
import { getPeriodDonorStats } from "@donationwatch/data/queries/get-period-donor-stats";
import { getPartiesSum } from "@donationwatch/data/queries/years-overview-stats";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";

import { DonationYearsTreemapLoading } from "@/components/charts/donation-years-treemap";
import { DonorReceiverHistogramLoading } from "@/components/charts/donor-receiver-histogram";
import {
  RouteDonationsAlert,
  RouteDonationsGate,
  RouteDonationsReady,
  YearsRouteDonationsProvider,
} from "@/components/donations/route-donations-context";
import { YearsDonorsSummary } from "@/components/donors/years-donors-summary";
import {
  Article,
  ArticleSectionColumn,
  ArticleSectionOneColumns,
  ArticleSectionTitle,
  ArticleSectionTwoColumns,
  ArticleSectionWrapper,
} from "@/components/layout/article";
import Loading from "@/components/loading/loading";
import {
  fitMetaDescription,
  generateAlternates,
  isCanonicalYearRange,
} from "@/utils/meta";
import { notFoundMetadata } from "@/utils/not-found-metadata";

import { YearsDonorsStatsProvider } from "./_components/years-donors-stats-context";
import {
  YearsDonorsHistogram,
  YearsDonorsHistogramText,
  YearsDonorsInterests,
  YearsDonorsLeadText,
  YearsDonorsList,
  YearsDonorsTreemap,
} from "./_components/years-donors-widgets";

/** The period's totals, shared by the meta description and the page lead. */
const loadYearsDonorsData = cache(
  async (country: TrackedCountry, yearsParam: string) => {
    const years = deserializeYears(yearsParam);
    const [countryConfig, partySums] = await Promise.all([
      getCountryConfig(country),
      getPartyYearStatsByYear(country),
    ]);
    const hasDonors = hasFeature(countryConfig, Features.Donors);
    // Same totals as the overview page, so both pages state the same figures
    const { sum, count } = getPartiesSum(
      countryConfig,
      partySums,
      getPartiesByYears(years, getPartiesSync(countryConfig.id)),
      years,
    );
    // Only single years and legislative periods have precomputed donor stats
    const donorStats =
      hasDonors && count > 0
        ? getPeriodDonorStats(await getCountryPeriodDonorStats(country), years)
        : undefined;

    return { years, countryConfig, partySums, sum, count, donorStats };
  },
);

export async function generateMetadata(
  props: PageProps<"/[locale]/[country]/[years]/donors">,
): Promise<Metadata> {
  const params = await props.params;

  if (!isValidMetadataLocale(params.locale)) return notFoundMetadata;
  if (!isValidCountry(params.country)) return notFoundMetadata;
  setRequestLocale(params.locale);

  const { locale, country } = params;
  const years = params.years;

  const [t, tCommon, tCountries, tPageTitle, donorsData] = await Promise.all([
    getTranslations({ locale }),
    getTranslations({ locale, namespace: "common" }),
    getTranslations({ locale, namespace: "countries" }),
    getTranslations({ locale, namespace: "page_title" }),
    loadYearsDonorsData(country, years),
  ]);

  const {
    years: deserializedYears,
    countryConfig,
    sum,
    donorStats,
  } = donorsData;
  const yearsRange = formatYearsRange(deserializedYears);
  const countryName = getCountryName(countryConfig, tCountries);
  const formatAmount = (amount: number) =>
    formatCompactCountryCurrency(locale, amount, countryConfig);

  // Three top donors, then two, then one
  const topDonorsSentences = donorStats
    ? [3, 2, 1]
        .filter((n) => n <= donorStats.topDonors.length)
        .map((n) =>
          tPageTitle("years.top_donors", {
            donors: donorStats.topDonors
              .slice(0, n)
              .map(
                (donor) =>
                  `${getDonorName(donor.name, tCommon)} (${formatAmount(donor.sum)})`,
              )
              .join(", "),
          }),
        )
    : [];
  const description = donorStats
    ? fitMetaDescription(
        tPageTitle("years.donors_description", {
          partial: String(isYearInProgress(deserializedYears)),
          year: yearsRange,
          country: countryName,
          sum: formatAmount(sum),
          donorCount: donorStats.donorCount,
          formattedDonorCount: formatNumber(locale, donorStats.donorCount),
        }),
        [topDonorsSentences],
      )
    : t("donors.description", {
        year: yearsRange,
        country: countryName,
      });

  return {
    title: tPageTitle("years.donors", {
      year: yearsRange,
      country: countryName,
    }),
    description,
    alternates: generateAlternates(`${country}/${years}/donors`),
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

export default async function YearPage(
  props: PageProps<"/[locale]/[country]/[years]/donors">,
) {
  const params = await props.params;

  if (!isValidLocale(params.locale)) return notFound();
  if (!isValidCountry(params.country)) return notFound();
  setRequestLocale(params.locale);

  const [t, tCountries, donorsData] = await Promise.all([
    getTranslations({ locale: params.locale }),
    getTranslations({ locale: params.locale, namespace: "countries" }),
    loadYearsDonorsData(params.country, params.years),
  ]);
  const { years, countryConfig, partySums, sum, count, donorStats } =
    donorsData;

  if (!hasFeature(countryConfig, Features.Donors)) {
    return notFound();
  }

  if (!hasYearSums(partySums, years)) {
    return redirect(
      `/${params.locale}/${params.country}/${params.years}/overview`,
    );
  }

  const donorInterests = hasFeature(countryConfig, Features.DonorInterests)
    ? await getCountryDonorInterests(countryConfig.id)
    : undefined;
  const countryName = getCountryName(countryConfig, tCountries);
  const yearsRange = formatYearsRange(years);
  const treemapTitle = t("donors.detail.title");
  const treemapSubtitle = t("donors.detail.subtitle", {
    country: countryName,
    years: yearsRange,
  });
  const histogramTitle = t("donors.histogram.title");
  const histogramSubtitle = t("donors.histogram.subtitle", {
    country: countryName,
    years: yearsRange,
  });

  // Every state keeps the h1 and the server-rendered summary: neither depends
  // on the filters or the client data.
  const sectionLead = (
    <>
      <ArticleSectionTitle
        as={"h1"}
        id={"sec-years-donors"}
        title={t("donors.detail.heading", {
          country: countryName,
          years: yearsRange,
        })}
        tocTitle={t("donors.detail.toc_title")}
      />
      <YearsDonorsSummary
        years={years}
        countryName={countryName}
        inProgress={isYearInProgress(years)}
        sum={sum}
        count={count}
        donorStats={donorStats}
      />
    </>
  );

  return (
    <Article>
      <YearsRouteDonationsProvider years={years}>
        <YearsDonorsStatsProvider
          ssrStats={donorStats?.yearsDonors}
          donorInterests={donorInterests}
        >
          <RouteDonationsGate
            fallback={
              <ArticleSectionWrapper id={"sec-years-donors"}>
                <ArticleSectionOneColumns>
                  <ArticleSectionColumn>
                    {sectionLead}
                    <RouteDonationsAlert className="mb-6" />
                  </ArticleSectionColumn>
                </ArticleSectionOneColumns>
              </ArticleSectionWrapper>
            }
          >
            <ArticleSectionWrapper id={"sec-years-donors"}>
              <ArticleSectionTwoColumns>
                <ArticleSectionColumn>
                  {sectionLead}
                  <p className="mb-6">{t("donors.detail.summary")}</p>
                  <p className="mb-6">{t("donors.detail.summary2")}</p>
                  <YearsDonorsLeadText />
                </ArticleSectionColumn>
                <ArticleSectionColumn>
                  <RouteDonationsReady
                    fallback={
                      <DonationYearsTreemapLoading
                        title={treemapTitle}
                        subtitle={treemapSubtitle}
                        years={years}
                      />
                    }
                  >
                    <YearsDonorsTreemap
                      title={treemapTitle}
                      subtitle={treemapSubtitle}
                    />
                  </RouteDonationsReady>
                </ArticleSectionColumn>
              </ArticleSectionTwoColumns>
            </ArticleSectionWrapper>

            <ArticleSectionWrapper id={"sec-histogram"}>
              <ArticleSectionOneColumns>
                <ArticleSectionColumn>
                  <ArticleSectionTitle
                    as={"h2"}
                    id={"sec-histogram"}
                    title={histogramTitle}
                    tocTitle={t("donors.histogram.toc_title")}
                  />
                  <p className="mb-6">{t("donors.histogram.p0")}</p>
                  <RouteDonationsReady
                    fallback={
                      <div className="mb-6">
                        <DonorReceiverHistogramLoading
                          title={histogramTitle}
                          subtitle={histogramSubtitle}
                          years={years}
                        />
                      </div>
                    }
                  >
                    <YearsDonorsHistogram
                      title={histogramTitle}
                      subtitle={histogramSubtitle}
                    />
                  </RouteDonationsReady>
                  <YearsDonorsHistogramText />
                </ArticleSectionColumn>
              </ArticleSectionOneColumns>
            </ArticleSectionWrapper>

            <YearsDonorsInterests />

            <ArticleSectionWrapper id={"sec-donor-list"}>
              <ArticleSectionOneColumns>
                <ArticleSectionColumn>
                  <ArticleSectionTitle
                    as={"h2"}
                    id={"sec-donor-list"}
                    title={t("donors.list.title")}
                    tocTitle={t("donors.list.toc_title")}
                  />
                  <p className="mb-6">{t("donors.list.p0")}</p>
                  <RouteDonationsReady
                    fallback={<Loading heightClass="h-[400px]" />}
                  >
                    <YearsDonorsList />
                  </RouteDonationsReady>
                </ArticleSectionColumn>
              </ArticleSectionOneColumns>
            </ArticleSectionWrapper>
          </RouteDonationsGate>
        </YearsDonorsStatsProvider>
      </YearsRouteDonationsProvider>
    </Article>
  );
}
