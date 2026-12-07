"use client";

import { Features, hasFeature } from "@donationwatch/core/utils/features";

import { InfoAlert } from "@/components/alert";
import { DonationPerMonthChart } from "@/components/charts/donation-per-month-chart";
import { DonationSumChart } from "@/components/charts/donation-sum-chart";
import { RouteDonationsBoundary } from "@/components/donations/route-donations-boundary";
import {
  ArticleSectionColumn,
  ArticleSectionOneColumns,
  ArticleSectionTitle,
  ArticleSectionTwoColumns,
  ArticleSectionWrapper,
} from "@/components/layout/article";
import { useRequiredCountryConfig } from "@/components/providers/country-provider";
import { YearBarsPageText } from "@/components/years/year-bars-page-text";
import { YearTimelineYearText } from "@/components/years/year-timeline-year-text";
import { YearTimeseriesText } from "@/components/years/year-timeseries-text";
import { useYearsRouteDonations } from "@/hooks/use-route-donations";

interface YearsTimelineClientPageProps {
  years: string[];
  resolution: "month" | "year";
  timelineTitle: string;
  timelineTocTitle: string;
  timelineSummary: string;
  sumChartTitle: string;
  sumChartSubtitle: string;
  perMonthTitle: string;
  perMonthDescription: string;
  perMonthSubtitle: string;
  yearResolutionNote: string;
}

export const YearsTimelineClientPage = ({
  years,
  resolution,
  timelineTitle,
  timelineTocTitle,
  timelineSummary,
  sumChartTitle,
  sumChartSubtitle,
  perMonthTitle,
  perMonthDescription,
  perMonthSubtitle,
  yearResolutionNote,
}: YearsTimelineClientPageProps) => {
  const country = useRequiredCountryConfig();
  const {
    donations: filteredDonations,
    activeYears,
    activeParties,
    status,
    resetFilters,
  } = useYearsRouteDonations(years);

  return (
    <RouteDonationsBoundary status={status} onResetFilters={resetFilters}>
      <>
        {resolution === "month" ? (
          <ArticleSectionWrapper id={"sec-timeline"}>
            <ArticleSectionOneColumns>
              <ArticleSectionColumn>
                <ArticleSectionTitle
                  as={"h1"}
                  id={"sec-timeline"}
                  title={timelineTitle}
                  tocTitle={timelineTocTitle}
                />
                <p className="mb-6">{timelineSummary}</p>
                <YearTimeseriesText
                  parties={activeParties}
                  years={activeYears}
                  donations={filteredDonations}
                />
              </ArticleSectionColumn>
              <ArticleSectionColumn>
                <DonationSumChart
                  title={sumChartTitle}
                  subtitle={sumChartSubtitle}
                  years={activeYears}
                  parties={activeParties}
                  donations={filteredDonations}
                />
              </ArticleSectionColumn>
            </ArticleSectionOneColumns>
          </ArticleSectionWrapper>
        ) : null}
        <ArticleSectionWrapper id={"sec-per-month"}>
          <ArticleSectionTwoColumns>
            <ArticleSectionColumn>
              <ArticleSectionTitle
                as={"h2"}
                id={"sec-per-month"}
                title={perMonthTitle}
              />

              {resolution === "year" && hasFeature(country, Features.Date) && (
                <div className="mb-6">
                  <InfoAlert>{yearResolutionNote}</InfoAlert>
                </div>
              )}

              <p className="mb-6">{perMonthDescription}</p>
              {resolution === "month" ? (
                <YearBarsPageText
                  parties={activeParties}
                  years={activeYears}
                  donations={filteredDonations}
                />
              ) : (
                <YearTimelineYearText
                  parties={activeParties}
                  years={activeYears}
                  donations={filteredDonations}
                />
              )}
            </ArticleSectionColumn>
            <ArticleSectionColumn>
              <div>
                <DonationPerMonthChart
                  title={perMonthTitle}
                  subtitle={perMonthSubtitle}
                  resolution={resolution}
                  years={activeYears}
                  parties={activeParties}
                  donations={filteredDonations}
                />
              </div>
            </ArticleSectionColumn>
          </ArticleSectionTwoColumns>
        </ArticleSectionWrapper>
      </>
    </RouteDonationsBoundary>
  );
};
