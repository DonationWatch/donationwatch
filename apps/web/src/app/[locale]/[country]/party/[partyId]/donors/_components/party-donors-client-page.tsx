"use client";

import type { DonorInterestMap } from "@donationwatch/core/types/interests";
import type { Party } from "@donationwatch/core/types/party";
import type { PartyDonorStats } from "@donationwatch/data/queries/get-party-donor-stats";

import { PartyField } from "@donationwatch/core/types/party";
import { Features, hasFeature } from "@donationwatch/core/utils/features";

import { DonationTypesTreemap } from "@/components/charts/donation-types-treemap";
import { DonationYearsTreemap } from "@/components/charts/donation-years-treemap";
import { DonorTypesTreemap } from "@/components/charts/donor-types-treemap";
import { LoadingChartCard } from "@/components/charts/expandable-react-echart";
import { DonorOverviewList } from "@/components/donors/donor-overview-list";
import { FilterEmptyState } from "@/components/filter/filter-empty-state";
import { PartyInterestsSection } from "@/components/interests/party-interests-section";
import {
  ArticleSectionColumn,
  ArticleSectionOneColumns,
  ArticleSectionTitle,
  ArticleSectionWrapper,
} from "@/components/layout/article";
import Loading from "@/components/loading/loading";
import { LoadingPartyDonorTypeText } from "@/components/parties/part-donor-type-text";
import { LoadingPartyDonationTypeText } from "@/components/parties/party-donation-type-text";
import { PartyDonorPageText } from "@/components/parties/party-donor-page-text";
import { useRequiredCountryConfig } from "@/components/providers/country-provider";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";
import { usePartyRouteDonations } from "@/hooks/use-route-donations";

import { usePartyViaSummary } from "./original-receivers/use-party-via-summary";
import { PartyDonorChurnSection } from "./party-donor-churn-section";
import { PartyDonorConcentrationSection } from "./party-donor-concentration-section";
import { PartyOriginalReceivers } from "./party-original-receivers";

interface PartyDonorsClientPageProps {
  party: Party;
  ssrStats?: PartyDonorStats | null;
  latestYearInProgress: boolean;
  donorInterests?: DonorInterestMap;
  treemapTitle: string;
  treemapSubtitle: string;
  donorTypesTitle: string;
  donorTypesTreemapTitle: string;
  donorTypesTreemapSubtitle: string;
  donationTypesTitle: string;
  donationTypesTreemapTitle: string;
  donationTypesTreemapSubtitle: string;
  listTitle: string;
  listTocTitle: string;
  listP0: string;
}

export const PartyDonorsClientPage = ({
  party,
  ssrStats,
  latestYearInProgress,
  donorInterests,
  treemapTitle,
  treemapSubtitle,
  donorTypesTitle,
  donorTypesTreemapTitle,
  donorTypesTreemapSubtitle,
  donationTypesTitle,
  donationTypesTreemapTitle,
  donationTypesTreemapSubtitle,
  listTitle,
  listTocTitle,
  listP0,
}: PartyDonorsClientPageProps) => {
  const country = useRequiredCountryConfig();
  const tData = useTranslations("data");
  const {
    donations: filteredDonations,
    hasData,
    isPending: isPendingClientDonations,
    error,
    isEmptyFiltered,
    resetFilters,
  } = usePartyRouteDonations(party);

  const viaSummary = usePartyViaSummary(party, filteredDonations);

  if (!ssrStats && isPendingClientDonations) {
    return <Loading heightClass="h-[80vh]" />;
  }

  if (!isPendingClientDonations && (error || !hasData)) {
    return <div>{tData("error")}</div>;
  }

  if (!isPendingClientDonations && isEmptyFiltered) {
    return <FilterEmptyState onReset={resetFilters} />;
  }

  return (
    <>
      <ArticleSectionWrapper id={"sec-party-donors"}>
        <ArticleSectionOneColumns>
          <ArticleSectionColumn>
            <PartyDonorPageText
              party={party}
              donations={filteredDonations}
              ssrStats={ssrStats}
              latestYearInProgress={latestYearInProgress}
              chart={
                isPendingClientDonations ? (
                  <LoadingChartCard
                    height={600}
                    title={treemapTitle}
                    subtitle={treemapSubtitle}
                    feature="treemap"
                  />
                ) : (
                  <DonationYearsTreemap
                    parties={[party]}
                    tooSmallAreaColor={party[PartyField.Color]}
                    title={treemapTitle}
                    subtitle={treemapSubtitle}
                    donations={filteredDonations}
                  />
                )
              }
            />
          </ArticleSectionColumn>
        </ArticleSectionOneColumns>
      </ArticleSectionWrapper>

      {hasFeature(country, Features.Donors) ? (
        <>
          <PartyDonorConcentrationSection
            party={party}
            donations={isPendingClientDonations ? undefined : filteredDonations}
            ssrSummary={ssrStats?.concentration}
          />
          <PartyDonorChurnSection
            party={party}
            donations={isPendingClientDonations ? undefined : filteredDonations}
            ssrSummary={ssrStats?.churn}
          />
        </>
      ) : null}

      {hasFeature(country, Features.DonorType) ? (
        <ArticleSectionWrapper id={"sec-party-donor-types"}>
          <ArticleSectionOneColumns>
            <ArticleSectionColumn>
              <ArticleSectionTitle
                id={"sec-party-donor-types"}
                title={donorTypesTitle}
              />
              <LoadingPartyDonorTypeText
                party={party}
                donations={filteredDonations}
                ssrDonorTypes={ssrStats?.donorTypes}
                chart={
                  isPendingClientDonations ? (
                    <LoadingChartCard
                      height={600}
                      title={donorTypesTreemapTitle}
                      subtitle={donorTypesTreemapSubtitle}
                      feature="treemap"
                    />
                  ) : (
                    <DonorTypesTreemap
                      parties={[party]}
                      title={donorTypesTreemapTitle}
                      subtitle={donorTypesTreemapSubtitle}
                      donations={filteredDonations}
                    />
                  )
                }
              />
            </ArticleSectionColumn>
          </ArticleSectionOneColumns>
        </ArticleSectionWrapper>
      ) : null}

      {hasFeature(country, Features.DonationType) ? (
        <ArticleSectionWrapper id={"sec-party-donation-types"}>
          <ArticleSectionOneColumns>
            <ArticleSectionColumn>
              <ArticleSectionTitle
                id={"sec-party-donation-types"}
                title={donationTypesTitle}
              />
              <LoadingPartyDonationTypeText
                party={party}
                donations={filteredDonations}
                ssrDonationTypes={ssrStats?.donationTypes}
                chart={
                  isPendingClientDonations ? (
                    <LoadingChartCard
                      height={600}
                      title={donationTypesTreemapTitle}
                      subtitle={donationTypesTreemapSubtitle}
                      feature="treemap"
                    />
                  ) : (
                    <DonationTypesTreemap
                      parties={[party]}
                      title={donationTypesTreemapTitle}
                      subtitle={donationTypesTreemapSubtitle}
                      donations={filteredDonations}
                    />
                  )
                }
              />
            </ArticleSectionColumn>
          </ArticleSectionOneColumns>
        </ArticleSectionWrapper>
      ) : null}

      {/* Contributing Committees Section */}
      {viaSummary.hasViaData ? (
        <PartyOriginalReceivers summary={viaSummary} />
      ) : null}

      {/* Policy Interest & Lobby Groups Breakdown */}
      {hasFeature(country, Features.DonorInterests) && donorInterests ? (
        <ArticleSectionWrapper id={"sec-party-interests"}>
          <PartyInterestsSection
            party={party}
            donations={filteredDonations}
            donorInterests={donorInterests}
            isPendingClientDonations={isPendingClientDonations}
          />
        </ArticleSectionWrapper>
      ) : null}

      <ArticleSectionWrapper id={"sec-donor-list"}>
        <ArticleSectionOneColumns>
          <ArticleSectionColumn>
            <ArticleSectionTitle
              id={"sec-donor-list"}
              title={listTitle}
              tocTitle={listTocTitle}
            />
            <p className="mb-6">{listP0}</p>
            {isPendingClientDonations ? (
              <Loading />
            ) : (
              <DonorOverviewList
                countryConfig={country}
                party={party}
                donations={filteredDonations}
              />
            )}
          </ArticleSectionColumn>
        </ArticleSectionOneColumns>
      </ArticleSectionWrapper>
    </>
  );
};
