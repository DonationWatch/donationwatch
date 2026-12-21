import type { Metadata } from "next";

import { getCountryName } from "@donationwatch/core/utils/countries";
import { Features, hasFeature } from "@donationwatch/core/utils/features";
import { formatYearsRange } from "@donationwatch/core/utils/formatter";
import {
  canShowYearsTimeline,
  hasYearSums,
  yearPartiesHaveDatedDonations,
  yearPartiesHaveYearOnlyDonations,
} from "@donationwatch/core/utils/party";
import { deserializeYears } from "@donationwatch/core/utils/serializers";
import {
  isValidCountry,
  isValidLocale,
} from "@donationwatch/core/utils/validate";
import { getPartyYearStatsByYear } from "@donationwatch/data/loader/party-year-stats";
import { getCountryConfig } from "@donationwatch/data/queries/get-country-config";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound, redirect } from "next/navigation";

import { InfoAlert } from "@/components/alert";
import { DonationPerMonthChartLoading } from "@/components/charts/donation-per-month-chart";
import { DonationSumChartLoading } from "@/components/charts/donation-sum-chart";
import {
  RouteDonationsAlert,
  RouteDonationsGate,
  RouteDonationsReady,
  YearsRouteDonationsProvider,
} from "@/components/donations/route-donations-context";
import {
  Article,
  ArticleSectionColumn,
  ArticleSectionOneColumns,
  ArticleSectionTitle,
  ArticleSectionTwoColumns,
  ArticleSectionWrapper,
} from "@/components/layout/article";
import { generateAlternates } from "@/utils/meta";
import { notFoundMetadata } from "@/utils/not-found-metadata";

import {
  YearsTimelinePerMonthChart,
  YearsTimelinePeriodText,
  YearsTimelineSumChart,
  YearsTimelineTimeseriesText,
} from "./_components/years-timeline-widgets";

export async function generateMetadata(
  props: PageProps<"/[locale]/[country]/[years]/timeline">,
): Promise<Metadata> {
  const params = await props.params;

  if (!isValidLocale(params.locale)) return notFoundMetadata;
  if (!isValidCountry(params.country)) return notFoundMetadata;
  setRequestLocale(params.locale);

  const { country } = params;

  const [t, tCountries, tPageTitle, countryConfig, partySums] =
    await Promise.all([
      getTranslations({ locale: params.locale }),
      getTranslations({ locale: params.locale, namespace: "countries" }),
      getTranslations({ locale: params.locale, namespace: "page_title" }),
      getCountryConfig(country),
      getPartyYearStatsByYear(country),
    ]);
  const years = deserializeYears(params.years);

  if (!canShowYearsTimeline(countryConfig, partySums, years)) {
    return notFoundMetadata;
  }

  if (!hasYearSums(partySums, years)) {
    return redirect(
      `/${params.locale}/${params.country}/${params.years}/overview`,
    );
  }

  const yearsRange = formatYearsRange(years);
  const countryName = getCountryName(countryConfig, tCountries);
  const description = t("timeline.description", {
    years: yearsRange,
    country: countryName,
  });

  return {
    title: tPageTitle("years.timeline", {
      year: formatYearsRange(years),
      country: getCountryName(countryConfig, tCountries),
    }),
    description,
    alternates: generateAlternates(`${country}/${params.years}/timeline`),
    robots: {
      index: false,
      follow: true,
    },
  };
}
export default async function TimelinePage(
  props: PageProps<"/[locale]/[country]/[years]/timeline">,
) {
  const params = await props.params;

  if (!isValidLocale(params.locale)) return notFound();
  if (!isValidCountry(params.country)) return notFound();
  setRequestLocale(params.locale);

  const years = deserializeYears(params.years);
  const [t, tCountries, countryConfig, partyYearSums] = await Promise.all([
    getTranslations({ locale: params.locale }),
    getTranslations({ locale: params.locale, namespace: "countries" }),
    getCountryConfig(params.country),
    getPartyYearStatsByYear(params.country),
  ]);

  if (!canShowYearsTimeline(countryConfig, partyYearSums, years)) {
    return notFound();
  }

  const hasYearOnlyDonations = yearPartiesHaveYearOnlyDonations(
    partyYearSums,
    years,
  );

  const hasDate = hasFeature(countryConfig, Features.Date);
  const showTimeseries =
    hasDate && yearPartiesHaveDatedDonations(partyYearSums, years);
  const barResolution: "month" | "year" | undefined =
    !hasYearOnlyDonations && hasDate
      ? "month"
      : years.length > 1
        ? "year"
        : undefined;
  const chartStrings =
    barResolution === "month"
      ? {
          title: "per_month.title" as const,
          subtitle: "per_month.subtitle" as const,
          description: "per_month.description" as const,
        }
      : {
          title: "per_year.title" as const,
          subtitle: "per_year.subtitle" as const,
          description: "per_year.description" as const,
        };

  const countryName = getCountryName(countryConfig, tCountries);
  const yearsRange = formatYearsRange(years);
  const timelineTitle = t("timeline.detail.title");
  const timelineTocTitle = t("timeline.detail.toc_title");
  const timelineSummary = t("timeline.detail.summary");
  const sumChartTitle = t("years.title");
  const sumChartSubtitle = t("years.subtitle", {
    country: countryName,
    years: yearsRange,
  });
  const perMonthTitle = t(chartStrings.title);
  const perMonthDescription = t(chartStrings.description);
  const perMonthSubtitle = t(chartStrings.subtitle, {
    country: countryName,
    years: yearsRange,
  });

  const timelineLead = (
    <>
      <ArticleSectionTitle
        as={"h1"}
        id={"sec-timeline"}
        title={timelineTitle}
        tocTitle={timelineTocTitle}
      />
      <p className="mb-6">{timelineSummary}</p>
    </>
  );

  const perMonthLead = (
    <>
      <ArticleSectionTitle
        as={showTimeseries ? "h2" : "h1"}
        id={"sec-per-month"}
        title={perMonthTitle}
      />
      {barResolution === "year" && hasDate ? (
        <div className="mb-6">
          <InfoAlert>{t("timeline.year_resolution_note")}</InfoAlert>
        </div>
      ) : null}
      <p className="mb-6">{perMonthDescription}</p>
    </>
  );

  return (
    <Article>
      <YearsRouteDonationsProvider years={years}>
        <RouteDonationsGate
          fallback={
            <ArticleSectionWrapper
              id={showTimeseries ? "sec-timeline" : "sec-per-month"}
            >
              <ArticleSectionOneColumns>
                <ArticleSectionColumn>
                  {showTimeseries ? timelineLead : perMonthLead}
                  <RouteDonationsAlert className="mb-6" />
                </ArticleSectionColumn>
              </ArticleSectionOneColumns>
            </ArticleSectionWrapper>
          }
        >
          {showTimeseries ? (
            <ArticleSectionWrapper id={"sec-timeline"}>
              <ArticleSectionOneColumns>
                <ArticleSectionColumn>
                  {timelineLead}
                  <RouteDonationsReady fallback={null}>
                    <YearsTimelineTimeseriesText />
                  </RouteDonationsReady>
                </ArticleSectionColumn>
                <ArticleSectionColumn>
                  <RouteDonationsReady
                    fallback={
                      <DonationSumChartLoading
                        title={sumChartTitle}
                        subtitle={sumChartSubtitle}
                        years={years}
                      />
                    }
                  >
                    <YearsTimelineSumChart
                      title={sumChartTitle}
                      subtitle={sumChartSubtitle}
                    />
                  </RouteDonationsReady>
                </ArticleSectionColumn>
              </ArticleSectionOneColumns>
            </ArticleSectionWrapper>
          ) : null}
          {barResolution ? (
            <ArticleSectionWrapper id={"sec-per-month"}>
              <ArticleSectionTwoColumns>
                <ArticleSectionColumn>
                  {perMonthLead}
                  <RouteDonationsReady fallback={null}>
                    <YearsTimelinePeriodText resolution={barResolution} />
                  </RouteDonationsReady>
                </ArticleSectionColumn>
                <ArticleSectionColumn>
                  <RouteDonationsReady
                    fallback={
                      <DonationPerMonthChartLoading
                        title={perMonthTitle}
                        subtitle={perMonthSubtitle}
                        years={years}
                      />
                    }
                  >
                    <YearsTimelinePerMonthChart
                      resolution={barResolution}
                      title={perMonthTitle}
                      subtitle={perMonthSubtitle}
                    />
                  </RouteDonationsReady>
                </ArticleSectionColumn>
              </ArticleSectionTwoColumns>
            </ArticleSectionWrapper>
          ) : null}
        </RouteDonationsGate>
      </YearsRouteDonationsProvider>
    </Article>
  );
}
