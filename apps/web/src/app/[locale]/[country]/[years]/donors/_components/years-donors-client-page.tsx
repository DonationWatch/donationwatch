"use client";

import type { DonorInterestMap } from "@donationwatch/core/types/interests";

import { Features, hasFeature } from "@donationwatch/core/utils/features";

import { DonationYearsTreemap } from "@/components/charts/donation-years-treemap";
import { DonorReceiverHistogram } from "@/components/charts/donor-receiver-histogram";
import { RouteDonationsBoundary } from "@/components/donations/route-donations-boundary";
import { DonorYearOverview } from "@/components/donors/donor-year-overview";
import { YearsDonorHistogramText } from "@/components/donors/years-donor-histogram-text";
import { YearsDonorPageText } from "@/components/donors/years-donor-page-text";
import { YearsInterestsSection } from "@/components/interests/party-interests-section";
import {
  ArticleSectionColumn,
  ArticleSectionOneColumns,
  ArticleSectionTitle,
  ArticleSectionTwoColumns,
  ArticleSectionWrapper,
} from "@/components/layout/article";
import { useRequiredCountryConfig } from "@/components/providers/country-provider";
import { useYearsRouteDonations } from "@/hooks/use-route-donations";

interface YearsDonorsClientPageProps {
  years: string[];
  donorInterests?: DonorInterestMap;
  treemapTitle: string;
  treemapSubtitle: string;
  histogramTitle: string;
  histogramSubtitle: string;
  sectionTitle: string;
  sectionTocTitle: string;
  histogramSectionTitle: string;
  histogramSectionTocTitle: string;
  summary: string;
  summary2: string;
  histogramP0: string;
  listTitle: string;
  listTocTitle: string;
  listP0: string;
}

export const YearsDonorsClientPage = ({
  years,
  donorInterests,
  treemapTitle,
  treemapSubtitle,
  histogramTitle,
  histogramSubtitle,
  sectionTitle,
  sectionTocTitle,
  histogramSectionTitle,
  histogramSectionTocTitle,
  summary,
  summary2,
  histogramP0,
  listTitle,
  listTocTitle,
  listP0,
}: YearsDonorsClientPageProps) => {
  const country = useRequiredCountryConfig();
  const {
    donations: filteredDonations,
    activeYears,
    activeParties,
    pendingStatus,
    resetFilters,
  } = useYearsRouteDonations(years);

  return (
    <RouteDonationsBoundary
      status={pendingStatus}
      onResetFilters={resetFilters}
    >
      <>
        <ArticleSectionWrapper id={"sec-years-donors"}>
          <ArticleSectionTwoColumns>
            <ArticleSectionColumn>
              <ArticleSectionTitle
                as={"h1"}
                id={"sec-years-donors"}
                title={sectionTitle}
                tocTitle={sectionTocTitle}
              />
              <p className="mb-6">{summary}</p>
              <p className="mb-6">{summary2}</p>
              <YearsDonorPageText
                years={activeYears}
                parties={activeParties}
                donations={filteredDonations}
              />
            </ArticleSectionColumn>
            <ArticleSectionColumn>
              <div>
                <DonationYearsTreemap
                  years={activeYears}
                  parties={activeParties}
                  title={treemapTitle}
                  subtitle={treemapSubtitle}
                  donations={filteredDonations}
                />
              </div>
            </ArticleSectionColumn>
          </ArticleSectionTwoColumns>
        </ArticleSectionWrapper>
        <ArticleSectionWrapper id={"sec-histogram"}>
          <ArticleSectionOneColumns>
            <ArticleSectionColumn>
              <ArticleSectionTitle
                as={"h2"}
                id={"sec-histogram"}
                title={histogramSectionTitle}
                tocTitle={histogramSectionTocTitle}
              />
              <p className="mb-6">{histogramP0}</p>
              <div className="mb-6">
                <DonorReceiverHistogram
                  years={activeYears}
                  parties={activeParties}
                  title={histogramTitle}
                  subtitle={histogramSubtitle}
                  donations={filteredDonations}
                />
              </div>
              <YearsDonorHistogramText
                years={activeYears}
                parties={activeParties}
                donations={filteredDonations}
              />
            </ArticleSectionColumn>
          </ArticleSectionOneColumns>
        </ArticleSectionWrapper>
        {hasFeature(country, Features.DonorInterests) && donorInterests && (
          <ArticleSectionWrapper id={"sec-party-interests"}>
            <YearsInterestsSection
              years={activeYears}
              donations={filteredDonations}
              donorInterests={donorInterests}
            />
          </ArticleSectionWrapper>
        )}
        <ArticleSectionWrapper id={"sec-donor-list"}>
          <ArticleSectionOneColumns>
            <ArticleSectionColumn>
              <ArticleSectionTitle
                as={"h2"}
                id={"sec-donor-list"}
                title={listTitle}
                tocTitle={listTocTitle}
              />
              <p className="mb-6">{listP0}</p>
              <DonorYearOverview
                years={activeYears}
                donations={filteredDonations}
              />
            </ArticleSectionColumn>
          </ArticleSectionOneColumns>
        </ArticleSectionWrapper>
      </>
    </RouteDonationsBoundary>
  );
};
