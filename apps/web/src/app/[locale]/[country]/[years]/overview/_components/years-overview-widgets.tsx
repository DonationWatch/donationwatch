"use client";

import type { ReceiverId } from "@donationwatch/core/types/donation";
import type { Party } from "@donationwatch/core/types/party";
import type { PartyYearStatsByYear } from "@donationwatch/data/loader/party-year-stats";
import type { PartySum } from "@donationwatch/data/queries/get-parties-sum";

import { DonationField } from "@donationwatch/core/types/donation";
import { PartyField } from "@donationwatch/core/types/party";
import {
  formatAnd,
  formatCountryCurrency,
  formatNumber,
} from "@donationwatch/core/utils/formatter";
import { getPartiesSum } from "@donationwatch/data/queries/get-parties-sum";
import { useLocale } from "next-intl";
import { useMemo } from "react";

import { DonationYearScatterPlot } from "@/components/charts/donation-year-scatter-plot";
import { DonationsPieChart } from "@/components/charts/donations-pie-chart";
import { useRouteDonationsContext } from "@/components/donations/route-donations-context";
import { FormatAnd } from "@/components/formatter";
import { TextPartyLink } from "@/components/parties/text-party-link";
import { useRequiredCountryConfig } from "@/components/providers/country-provider";
import { Translation } from "@/components/translation";
import { LoadedTopPartyDonations } from "@/components/years/top-party-year-donations";
import { useBrowserBasedLocale } from "@/hooks/use-browser-based-locale";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";

interface YearsOverviewStatsProps {
  parties: Party[];
  partyYearSums: PartyYearStatsByYear;
}

export const YearsOverviewStats = ({
  parties: initialParties,
  partyYearSums,
}: YearsOverviewStatsProps) => {
  const countryConfig = useRequiredCountryConfig();
  const t = useTranslations();
  const locale = useLocale();
  const browserBasedLocale = useBrowserBasedLocale();

  const {
    state: {
      donations: filteredDonations,
      activeYears,
      activeParties,
      activeFilters,
    },
  } = useRouteDonationsContext();

  const ssrStats = useMemo(
    () =>
      getPartiesSum(countryConfig, partyYearSums, activeParties, activeYears),
    [countryConfig, partyYearSums, activeParties, activeYears],
  );

  const { sum, sums } = useMemo(() => {
    if (filteredDonations.length > 0) {
      const partyStatsMap: Record<ReceiverId, { sum: number; count: number }> =
        {};

      initialParties.forEach((party) => {
        const partyId = party[PartyField.Id];
        if (activeFilters.activePartyIds.has(partyId)) {
          partyStatsMap[partyId] = { sum: 0, count: 0 };
        }
      });

      let totalSum = 0;

      for (let i = 0; i < filteredDonations.length; i++) {
        const d = filteredDonations[i];
        const partyId = d[DonationField.Receiver];
        const stats = partyStatsMap[partyId];
        if (stats) {
          const amount = d[DonationField.Amount];
          stats.sum += amount;
          stats.count += 1;
          totalSum += amount;
        }
      }

      const sortedSums = (Object.entries(partyStatsMap) as PartySum[]).toSorted(
        ([, dataA], [, dataB]) => dataB.sum - dataA.sum,
      );

      return {
        sum: totalSum,
        sums: sortedSums,
      };
    }

    return {
      sum: ssrStats.sum,
      sums: ssrStats.sums,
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

  const topDonationSums = useMemo(
    () => sums.toSorted((a, b) => b[1].sum - a[1].sum).slice(0, 5),
    [sums],
  );

  return (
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
                  items={topDonationSums.map(([receiverId, partySum]) => (
                    <span key={receiverId}>
                      <TextPartyLink party={receiverId} locale={locale} />(
                      {formatCountryCurrency(
                        browserBasedLocale,
                        partySum.sum,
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
      {mostDonations ? (
        <p className="mb-6">
          <Translation
            t={t}
            translationId={"overview.detail.most_donations"}
            variables={{
              party: <TextPartyLink party={mostDonations[0]} locale={locale} />,
              count: mostDonations[1].count,
              formattedCount: formatNumber(
                browserBasedLocale,
                mostDonations[1].count,
              ),
              sum: formatCountryCurrency(
                browserBasedLocale,
                mostDonations[1].sum,
                countryConfig,
              ),
            }}
          />
        </p>
      ) : null}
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
  );
};

interface YearsOverviewScatterPlotProps {
  title: string;
  subtitle: string;
}

export const YearsOverviewScatterPlot = ({
  title,
  subtitle,
}: YearsOverviewScatterPlotProps) => {
  const {
    state: { donations, activeYears, activeParties },
  } = useRouteDonationsContext();

  return (
    <DonationYearScatterPlot
      years={activeYears}
      parties={activeParties}
      title={title}
      subtitle={subtitle}
      donations={donations}
    />
  );
};
