import type { Metadata } from "next";

import { PartyField } from "@donationwatch/core/types/party";
import { getCountryName } from "@donationwatch/core/utils/countries";
import { Features, hasFeature } from "@donationwatch/core/utils/features";
import { formatYearsRange } from "@donationwatch/core/utils/formatter";
import { getPartyFullAndShortName } from "@donationwatch/core/utils/party";
import { getParty } from "@donationwatch/data/config/parties";
import { getPartyYearStatsByYear } from "@donationwatch/data/loader/party-year-stats";
import { getCountryConfig } from "@donationwatch/data/queries/get-country-config";
import { getSinglePartyYearAmounts } from "@donationwatch/data/queries/party-timeline-stats";
import {
  isValidCountry,
  isValidLocale,
  isValidParty,
} from "@donationwatch/data/queries/validate";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";

import { DonationPerMonthChartLoading } from "@/components/charts/donation-per-month-chart";
import { DonationSumChartLoading } from "@/components/charts/donation-sum-chart";
import {
  PartyRouteDonationsProvider,
  RouteDonationsAlert,
  RouteDonationsGate,
  RouteDonationsReady,
} from "@/components/donations/route-donations-context";
import {
  Article,
  ArticleSectionColumn,
  ArticleSectionOneColumns,
  ArticleSectionTitle,
  ArticleSectionWrapper,
} from "@/components/layout/article";
import { PartyStructuredData } from "@/components/schema";
import { generateAlternates } from "@/utils/meta";
import { notFoundMetadata } from "@/utils/not-found-metadata";

import {
  PartyTimelinePerYearChart,
  PartyTimelineSumChart,
  PartyTimelineYearList,
} from "./_components/party-timeline-widgets";

export async function generateMetadata(
  props: PageProps<"/[locale]/[country]/party/[partyId]/timeline">,
): Promise<Metadata> {
  const params = await props.params;

  if (!isValidLocale(params.locale)) return notFoundMetadata;
  if (!isValidCountry(params.country)) return notFoundMetadata;
  setRequestLocale(params.locale);

  const { country, partyId } = params;

  const [tCountries, tPageTitle, countryConfig] = await Promise.all([
    getTranslations({ locale: params.locale, namespace: "countries" }),
    getTranslations({ locale: params.locale, namespace: "page_title" }),
    getCountryConfig(country),
  ]);

  if (!isValidParty(partyId, countryConfig)) return notFoundMetadata;
  const party = getParty(countryConfig.id, partyId);
  const partyDisplayName = getPartyFullAndShortName(party);

  const countryName = getCountryName(countryConfig, tCountries);

  return {
    title: tPageTitle("party.timeline", {
      party: partyDisplayName,
      country: countryName,
    }),
    description: tPageTitle("party.timeline_description", {
      party: partyDisplayName,
      country: countryName,
    }),
    ...(hasFeature(countryConfig, Features.Donors)
      ? {
          robots: {
            index: false,
            follow: true,
          },
        }
      : {
          alternates: generateAlternates(
            `${country}/party/${partyId}/timeline`,
          ),
        }),
  };
}
export default async function TimelinePage(
  props: PageProps<"/[locale]/[country]/party/[partyId]/timeline">,
) {
  const params = await props.params;

  if (!isValidLocale(params.locale)) return notFound();
  if (!isValidCountry(params.country)) return notFound();
  setRequestLocale(params.locale);

  const { locale, country, partyId } = params;

  const [t, tCountries, countryConfig, partyYearSums] = await Promise.all([
    getTranslations({ locale }),
    getTranslations({ locale, namespace: "countries" }),
    getCountryConfig(country),
    getPartyYearStatsByYear(country),
  ]);

  if (!isValidParty(partyId, countryConfig)) return notFound();
  const party = getParty(countryConfig.id, partyId);

  if (!party) {
    return notFound();
  }

  const hasDate = hasFeature(countryConfig, Features.Date);
  const countryName = getCountryName(countryConfig, tCountries);
  const partyShort = party[PartyField.Short];
  const timelineTitle = t("party.timeline.detail.title", {
    party: partyShort,
  });
  const timelineSummary = t("party.timeline.detail.summary", {
    party: partyShort,
  });
  const chartTitle = t("party.timeline.chart_title", {
    party: partyShort,
  });
  const chartSubtitle = t("party.timeline.subtitle", {
    party: partyShort,
    country: countryName,
  });
  const perYearTitle = t("per_year_party.title", {
    party: partyShort,
  });
  const perYearSubtitle = t("per_year_party.subtitle", {
    country: countryName,
    years: formatYearsRange(countryConfig.years),
    party: partyShort,
  });

  return (
    <>
      {!hasFeature(countryConfig, Features.Donors) ? (
        <PartyStructuredData
          party={party}
          countryConfig={countryConfig}
          locale={locale}
          countryName={countryName}
        />
      ) : null}
      <Article>
        <PartyRouteDonationsProvider party={party}>
          <RouteDonationsGate
            fallback={
              <ArticleSectionWrapper id={"sec-timeline"}>
                <ArticleSectionOneColumns>
                  <ArticleSectionColumn>
                    <ArticleSectionTitle
                      id={"sec-timeline"}
                      title={timelineTitle}
                    />
                    {hasDate ? <p>{timelineSummary}</p> : null}
                    <RouteDonationsAlert className="mb-6" />
                  </ArticleSectionColumn>
                </ArticleSectionOneColumns>
              </ArticleSectionWrapper>
            }
          >
            {hasDate ? (
              <ArticleSectionWrapper id={"sec-timeline"}>
                <ArticleSectionOneColumns>
                  <ArticleSectionColumn>
                    <ArticleSectionTitle
                      id={"sec-timeline"}
                      title={timelineTitle}
                    />
                    <p>{timelineSummary}</p>
                  </ArticleSectionColumn>
                  <ArticleSectionColumn>
                    <RouteDonationsReady
                      fallback={
                        <DonationSumChartLoading
                          title={chartTitle}
                          subtitle={chartSubtitle}
                          years={countryConfig.years}
                        />
                      }
                    >
                      <PartyTimelineSumChart
                        party={party}
                        title={chartTitle}
                        subtitle={chartSubtitle}
                      />
                    </RouteDonationsReady>
                  </ArticleSectionColumn>
                </ArticleSectionOneColumns>
              </ArticleSectionWrapper>
            ) : null}
            <ArticleSectionWrapper id={"sec-per-year"}>
              <ArticleSectionOneColumns>
                <ArticleSectionColumn>
                  {hasDate ? (
                    <ArticleSectionTitle
                      id={"sec-per-year"}
                      title={perYearTitle}
                    />
                  ) : (
                    <ArticleSectionTitle
                      id={"sec-timeline"}
                      title={timelineTitle}
                    />
                  )}
                  <p className="mb-6">
                    {t("party.timeline.detail.per_year", {
                      party: partyShort,
                    })}
                  </p>
                  <RouteDonationsReady
                    fallback={
                      <div className="mb-6">
                        <DonationPerMonthChartLoading
                          title={perYearTitle}
                          subtitle={perYearSubtitle}
                          years={countryConfig.years}
                        />
                      </div>
                    }
                  >
                    <PartyTimelinePerYearChart
                      party={party}
                      title={perYearTitle}
                      subtitle={perYearSubtitle}
                    />
                  </RouteDonationsReady>
                  <PartyTimelineYearList
                    party={party}
                    ssrYearSums={getSinglePartyYearAmounts(
                      partyYearSums,
                      party[PartyField.Id],
                    )}
                  />
                </ArticleSectionColumn>
              </ArticleSectionOneColumns>
            </ArticleSectionWrapper>
          </RouteDonationsGate>
        </PartyRouteDonationsProvider>
      </Article>
    </>
  );
}
