"use client";

import type { Party } from "@donationwatch/core/types/party";

import { Features, hasFeature } from "@donationwatch/core/utils/features";

import { DonationPerMonthChart } from "@/components/charts/donation-per-month-chart";
import { DonationSumChart } from "@/components/charts/donation-sum-chart";
import { RouteDonationsBoundary } from "@/components/donations/route-donations-boundary";
import {
  ArticleSectionColumn,
  ArticleSectionOneColumns,
  ArticleSectionTitle,
  ArticleSectionWrapper,
} from "@/components/layout/article";
import { PartyTimelineText } from "@/components/parties/party-timeline-text";
import { useRequiredCountryConfig } from "@/components/providers/country-provider";
import { usePartyRouteDonations } from "@/hooks/use-route-donations";

interface PartyTimelineClientPageProps {
  party: Party;
  timelineTitle: string;
  timelineSummary: string;
  chartTitle: string;
  chartSubtitle: string;
  perYearTitle: string;
  perYearSubtitle: string;
}

export const PartyTimelineClientPage = ({
  party,
  timelineTitle,
  timelineSummary,
  chartTitle,
  chartSubtitle,
  perYearTitle,
  perYearSubtitle,
}: PartyTimelineClientPageProps) => {
  const country = useRequiredCountryConfig();
  const {
    donations: filteredDonations,
    activeYears,
    status,
    resetFilters,
  } = usePartyRouteDonations(party);

  return (
    <RouteDonationsBoundary status={status} onResetFilters={resetFilters}>
      <>
        {hasFeature(country, Features.Date) ? (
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
                <DonationSumChart
                  title={chartTitle}
                  subtitle={chartSubtitle}
                  years={activeYears}
                  parties={[party]}
                  limitToFirstDateYear={true}
                  donations={filteredDonations}
                />
              </ArticleSectionColumn>
            </ArticleSectionOneColumns>
          </ArticleSectionWrapper>
        ) : null}
        <ArticleSectionWrapper id={"sec-per-year"}>
          <ArticleSectionOneColumns>
            <ArticleSectionColumn>
              {hasFeature(country, Features.Date) ? (
                <ArticleSectionTitle id={"sec-per-year"} title={perYearTitle} />
              ) : (
                <ArticleSectionTitle
                  id={"sec-timeline"}
                  title={timelineTitle}
                />
              )}
              <PartyTimelineText
                party={party}
                donations={filteredDonations}
                chart={
                  <DonationPerMonthChart
                    donations={filteredDonations}
                    title={perYearTitle}
                    resolution={"year"}
                    subtitle={perYearSubtitle}
                    years={activeYears}
                    parties={[party]}
                  />
                }
              />
            </ArticleSectionColumn>
          </ArticleSectionOneColumns>
        </ArticleSectionWrapper>
      </>
    </RouteDonationsBoundary>
  );
};
