"use client";

import type { ReceiverId } from "@donationwatch/core/types/donation";
import type { Party } from "@donationwatch/core/types/party";
import type { PartyYearStatsByYear } from "@donationwatch/data/loader/party-year-stats";
import type { PartySum } from "@donationwatch/data/queries/get-parties-sum";
import type { ReactNode } from "react";

import { DonationField } from "@donationwatch/core/types/donation";
import { PartyField } from "@donationwatch/core/types/party";
import {
  formatAnd,
  formatCountryCurrency,
} from "@donationwatch/core/utils/formatter";
import { getPartiesSum } from "@donationwatch/data/queries/get-parties-sum";
import { useLocale } from "next-intl";
import { useMemo } from "react";

import { DonationYearScatterPlot } from "@/components/charts/donation-year-scatter-plot";
import { DonationsPieChart } from "@/components/charts/donations-pie-chart";
import { FilterEmptyState } from "@/components/filter/filter-empty-state";
import { FormatAnd } from "@/components/formatter";
import {
  ArticleSectionColumn,
  ArticleSectionOneColumns,
  ArticleSectionTitle,
  ArticleSectionWrapper,
} from "@/components/layout/article";
import Loading from "@/components/loading/loading";
import { TextPartyLink } from "@/components/parties/text-party-link";
import { useRequiredCountryConfig } from "@/components/providers/country-provider";
import { Translation } from "@/components/translation";
import { LoadedTopPartyDonations } from "@/components/years/top-party-year-donations";
import { useBrowserBasedLocale } from "@/hooks/use-browser-based-locale";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";
import { useYearsRouteDonations } from "@/hooks/use-route-donations";

interface YearsOverviewClientPageProps {
  years: string[];
  parties: Party[];
  partyYearSums: PartyYearStatsByYear;
  sectionTitle: string;
  sectionTocTitle: string;
  // Lead summary shown first in the section
  children?: ReactNode;
  scatterTitle: string;
  scatterSummary: string;
  scatterSubtitle: string;
}

export const YearsOverviewClientPage = ({
  years,
  parties: initialParties,
  partyYearSums,
  sectionTitle,
  sectionTocTitle,
  children,
  scatterTitle,
  scatterSummary,
  scatterSubtitle,
}: YearsOverviewClientPageProps) => {
  const countryConfig = useRequiredCountryConfig();
  const t = useTranslations();
  const tData = useTranslations("data");
  const locale = useLocale();
  const browserBasedLocale = useBrowserBasedLocale();

  const {
    donations: filteredDonations,
    activeYears,
    activeParties,
    activeFilters,
    isLoading,
    error,
    isEmptyFiltered,
    resetFilters,
  } = useYearsRouteDonations(years);

  const ssrStats = useMemo(() => {
    return getPartiesSum(
      countryConfig,
      partyYearSums,
      activeParties,
      activeYears,
    );
  }, [countryConfig, partyYearSums, activeParties, activeYears]);

  const { sum, sums, count } = useMemo(() => {
    if (filteredDonations && filteredDonations.length > 0) {
      const partyStatsMap: Record<ReceiverId, { sum: number; count: number }> =
        {};

      initialParties.forEach((party) => {
        const partyId = party[PartyField.Id];
        if (activeFilters.activePartyIds.has(partyId)) {
          partyStatsMap[partyId] = { sum: 0, count: 0 };
        }
      });

      let totalSum = 0;
      let totalCount = 0;

      for (let i = 0; i < filteredDonations.length; i++) {
        const d = filteredDonations[i];
        const partyId = d[DonationField.Receiver];
        const stats = partyStatsMap[partyId];
        if (stats) {
          const amount = d[DonationField.Amount];
          stats.sum += amount;
          stats.count += 1;
          totalSum += amount;
          totalCount += 1;
        }
      }

      const sortedSums = (Object.entries(partyStatsMap) as PartySum[]).toSorted(
        ([, dataA], [, dataB]) => dataB.sum - dataA.sum,
      );

      return {
        sum: totalSum,
        sums: sortedSums,
        count: totalCount,
      };
    }

    return {
      sum: ssrStats.sum,
      sums: ssrStats.sums,
      count: ssrStats.count,
    };
  }, [
    filteredDonations,
    ssrStats,
    initialParties,
    activeFilters.activePartyIds,
  ]);

  const mostDonations = useMemo(() => {
    let most: PartySum | undefined;
    sums.forEach((s) => {
      if (!most || most[1].count < s[1].count) most = s;
    });
    return most;
  }, [sums]);

  const topDonationSums = useMemo(() => {
    return sums.toSorted((a, b) => b[1].sum - a[1].sum).slice(0, 5);
  }, [sums]);

  if (error) return <div>{tData("error")}</div>;

  // Only the filtered content is replaced: the h1 and the server-rendered
  // summary (`children`) don't depend on the filters.
  const showEmptyState = !isLoading && isEmptyFiltered;

  return (
    <>
      <ArticleSectionWrapper id={"sec-years-overview"}>
        <ArticleSectionOneColumns>
          <ArticleSectionColumn>
            <ArticleSectionTitle
              as={"h1"}
              id={"sec-years-overview"}
              title={sectionTitle}
              tocTitle={sectionTocTitle}
            />
            {children}
            {showEmptyState ? (
              <FilterEmptyState onReset={resetFilters} />
            ) : (
              <>
                {topDonationSums.length ? (
                  <p className="mb-6">
                    <Translation
                      t={t}
                      translationId={"overview.detail.highest_sum"}
                      variables={{
                        years: formatAnd(browserBasedLocale, activeYears),
                        parties: (
                          <FormatAnd
                            locale={locale}
                            items={topDonationSums.map(([receiverId, sum]) => (
                              <span key={receiverId}>
                                <TextPartyLink
                                  party={receiverId}
                                  locale={locale}
                                />
                                (
                                {formatCountryCurrency(
                                  browserBasedLocale,
                                  sum.sum,
                                  countryConfig,
                                )}
                                )
                              </span>
                            ))}
                          />
                        ),
                      }}
                    />
                  </p>
                ) : null}
                {mostDonations && (
                  <p className="mb-6">
                    <Translation
                      t={t}
                      translationId={"overview.detail.most_donations"}
                      variables={{
                        party: (
                          <TextPartyLink
                            party={mostDonations[0]}
                            locale={locale}
                          />
                        ),
                        count: mostDonations[1].count,
                        sum: formatCountryCurrency(
                          browserBasedLocale,
                          mostDonations[1].sum,
                          countryConfig,
                        ),
                      }}
                    />
                  </p>
                )}
                <div className="mb-6">
                  <DonationsPieChart
                    years={activeYears}
                    partyYearsSums={partyYearSums}
                    sums={sums}
                  />
                </div>
                <LoadedTopPartyDonations
                  locale={locale}
                  donations={filteredDonations}
                  sums={sums}
                  sum={sum}
                />
              </>
            )}
          </ArticleSectionColumn>
        </ArticleSectionOneColumns>
      </ArticleSectionWrapper>

      {!showEmptyState && count > 0 ? (
        <ArticleSectionWrapper id={"sec-scatter"}>
          <ArticleSectionOneColumns>
            <ArticleSectionColumn>
              <ArticleSectionTitle
                as={"h2"}
                id={"sec-scatter"}
                title={scatterTitle}
              />
              <p className="mb-6">{scatterSummary}</p>
              {isLoading ? (
                <Loading />
              ) : (
                <DonationYearScatterPlot
                  years={activeYears}
                  parties={activeParties}
                  title={scatterTitle}
                  subtitle={scatterSubtitle}
                  donations={filteredDonations}
                />
              )}
            </ArticleSectionColumn>
          </ArticleSectionOneColumns>
        </ArticleSectionWrapper>
      ) : null}
    </>
  );
};
