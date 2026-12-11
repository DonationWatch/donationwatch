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
import { getPartiesSum } from "@donationwatch/data/queries/get-parties-sum";
import { getPeriodDonorStats } from "@donationwatch/data/queries/get-period-donor-stats";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";

import { YearsDonorsSummary } from "@/components/donors/years-donors-summary";
import { Article } from "@/components/layout/article";
import {
  fitMetaDescription,
  generateAlternates,
  isCanonicalYearRange,
} from "@/utils/meta";
import { notFoundMetadata } from "@/utils/not-found-metadata";

import { YearsDonorsClientPage } from "./_components/years-donors-client-page";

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
          donors: formatNumber(locale, donorStats.donorCount),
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

  return (
    <Article>
      <YearsDonorsClientPage
        years={years}
        donorInterests={donorInterests}
        sectionTitle={t("donors.detail.heading", {
          country: countryName,
          years: formatYearsRange(years),
        })}
        sectionTocTitle={t("donors.detail.toc_title")}
        summary={t("donors.detail.summary")}
        summary2={t("donors.detail.summary2")}
        treemapTitle={t("donors.detail.title")}
        treemapSubtitle={t("donors.detail.subtitle", {
          country: countryName,
          years: formatYearsRange(years),
        })}
        histogramSectionTitle={t("donors.histogram.title")}
        histogramSectionTocTitle={t("donors.histogram.toc_title")}
        histogramP0={t("donors.histogram.p0")}
        histogramTitle={t("donors.histogram.title")}
        histogramSubtitle={t("donors.histogram.subtitle", {
          country: countryName,
          years: formatYearsRange(years),
        })}
        listTitle={t("donors.list.title")}
        listTocTitle={t("donors.list.toc_title")}
        listP0={t("donors.list.p0")}
      >
        <YearsDonorsSummary
          years={years}
          countryName={countryName}
          inProgress={isYearInProgress(years)}
          sum={sum}
          count={count}
          donorStats={donorStats}
        />
      </YearsDonorsClientPage>
    </Article>
  );
}
