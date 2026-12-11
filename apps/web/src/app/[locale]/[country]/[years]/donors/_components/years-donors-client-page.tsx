"use client";

import type { DonorInterestMap } from "@donationwatch/core/types/interests";
import type { ReactNode } from "react";

import { Features, hasFeature } from "@donationwatch/core/utils/features";

import { ErrorAlert } from "@/components/alert";
import { DonationYearsTreemap } from "@/components/charts/donation-years-treemap";
import { DonorReceiverHistogram } from "@/components/charts/donor-receiver-histogram";
import { DonorYearOverview } from "@/components/donors/donor-year-overview";
import { YearsDonorHistogramText } from "@/components/donors/years-donor-histogram-text";
import { YearsDonorPageText } from "@/components/donors/years-donor-page-text";
import { FilterEmptyState } from "@/components/filter/filter-empty-state";
import { YearsInterestsSection } from "@/components/interests/party-interests-section";
import {
  ArticleSectionColumn,
  ArticleSectionOneColumns,
  ArticleSectionTitle,
  ArticleSectionTwoColumns,
  ArticleSectionWrapper,
} from "@/components/layout/article";
import Loading from "@/components/loading/loading";
import { useRequiredCountryConfig } from "@/components/providers/country-provider";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";
import { useYearsRouteDonations } from "@/hooks/use-route-donations";

interface YearsDonorsClientPageProps {
  years: string[];
  donorInterests?: DonorInterestMap;
  // Lead summary shown first in the section
  children?: ReactNode;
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
  children,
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
  const tData = useTranslations("data");
  const {
    donations: filteredDonations,
    activeYears,
    activeParties,
    pendingStatus,
    resetFilters,
  } = useYearsRouteDonations(years);

  // Every state keeps the h1 and the server-rendered summary (`children`):
  // neither depends on the filters or the client data.
  const sectionLead = (
    <>
      <ArticleSectionTitle
        as={"h1"}
        id={"sec-years-donors"}
        title={sectionTitle}
        tocTitle={sectionTocTitle}
      />
      {children}
    </>
  );

  if (pendingStatus === "error" || pendingStatus === "empty") {
    return (
      <ArticleSectionWrapper id={"sec-years-donors"}>
        <ArticleSectionOneColumns>
          <ArticleSectionColumn>
            {sectionLead}
            {pendingStatus === "error" ? (
              <ErrorAlert className="mb-6">{tData("error")}</ErrorAlert>
            ) : (
              <FilterEmptyState onReset={resetFilters} />
            )}
          </ArticleSectionColumn>
        </ArticleSectionOneColumns>
      </ArticleSectionWrapper>
    );
  }

  // While the donations load, the section headings and their static copy are
  // already in the server HTML; only the data-driven parts wait.
  const isReady = pendingStatus === "ready";

  return (
    <>
      <ArticleSectionWrapper id={"sec-years-donors"}>
        <ArticleSectionTwoColumns>
          <ArticleSectionColumn>
            {sectionLead}
            <p className="mb-6">{summary}</p>
            <p className="mb-6">{summary2}</p>
            {isReady ? (
              <YearsDonorPageText
                years={activeYears}
                parties={activeParties}
                donations={filteredDonations}
              />
            ) : null}
          </ArticleSectionColumn>
          <ArticleSectionColumn>
            {isReady ? (
              <div>
                <DonationYearsTreemap
                  years={activeYears}
                  parties={activeParties}
                  title={treemapTitle}
                  subtitle={treemapSubtitle}
                  donations={filteredDonations}
                />
              </div>
            ) : (
              <Loading />
            )}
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
            {isReady ? (
              <>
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
              </>
            ) : (
              <Loading />
            )}
          </ArticleSectionColumn>
        </ArticleSectionOneColumns>
      </ArticleSectionWrapper>
      {isReady &&
        hasFeature(country, Features.DonorInterests) &&
        donorInterests && (
          <YearsInterestsSection
            years={activeYears}
            donations={filteredDonations}
            donorInterests={donorInterests}
          />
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
            {isReady ? (
              <DonorYearOverview
                years={activeYears}
                donations={filteredDonations}
              />
            ) : (
              <Loading />
            )}
          </ArticleSectionColumn>
        </ArticleSectionOneColumns>
      </ArticleSectionWrapper>
    </>
  );
};
