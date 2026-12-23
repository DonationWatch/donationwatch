"use client";

import type {
  CountryElectionResults,
  ElectionRecord,
} from "@donationwatch/core/types/election-results";
import type { Party } from "@donationwatch/core/types/party";
import type {
  PartySum,
  PartySumsStats,
} from "@donationwatch/data/queries/years-overview-stats";

import { PartyField } from "@donationwatch/core/types/party";
import { computeDonationVsVoteShare } from "@donationwatch/core/utils/election-results";
import { Features, hasFeature } from "@donationwatch/core/utils/features";
import {
  formatAnd,
  formatCompactCountryCurrency,
  formatCountryCurrency,
  formatNumber,
  formatOneFractionPercent,
  formatYearsRange,
} from "@donationwatch/core/utils/formatter";
import { sumDonationsByParty } from "@donationwatch/data/queries/years-overview-stats";
import { useLocale } from "next-intl";
import { useCallback, useMemo } from "react";

import type { RouteDonationsContextValue } from "@/components/donations/route-donations-context";

import { DonationYearScatterPlot } from "@/components/charts/donation-year-scatter-plot";
import { DonationsPieChart } from "@/components/charts/donations-pie-chart";
import { ElectionResultsComparisonChart } from "@/components/charts/election-results-comparison-chart";
import {
  useRouteDonationsContext,
  useRouteStats,
} from "@/components/donations/route-donations-context";
import { FormatAnd } from "@/components/formatter";
import {
  ArticleSectionColumn,
  ArticleSectionOneColumns,
  ArticleSectionTitle,
  ArticleSectionWrapper,
} from "@/components/layout/article";
import { TextPartyLink } from "@/components/parties/text-party-link";
import { useRequiredCountryConfig } from "@/components/providers/country-provider";
import { ExternalTextLink } from "@/components/text-link";
import { Translation } from "@/components/translation";
import { LoadedTopPartyDonations } from "@/components/years/top-party-year-donations";
import { useBrowserBasedLocale } from "@/hooks/use-browser-based-locale";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";

interface YearsOverviewStatsProps {
  parties: Party[];
  // The unfiltered sums of `parties`, from the precomputed party year sums
  ssrStats: PartySumsStats;
}

export const YearsOverviewStats = ({
  parties,
  ssrStats,
}: YearsOverviewStatsProps) => {
  const countryConfig = useRequiredCountryConfig();
  const t = useTranslations();
  const locale = useLocale();
  const browserBasedLocale = useBrowserBasedLocale();

  const {
    state: { donations, activeYears },
  } = useRouteDonationsContext();

  const compute = useCallback(
    ({ donations, activeFilters }: RouteDonationsContextValue["state"]) =>
      sumDonationsByParty(
        donations,
        parties.filter((party) =>
          activeFilters.activePartyIds.has(party[PartyField.Id]),
        ),
      ),
    [parties],
  );
  const { sum, sums } = useRouteStats(ssrStats, compute);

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
      {mostDonations && hasFeature(countryConfig, Features.Donors) ? (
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
        <DonationsPieChart years={activeYears} sums={sums} />
      </div>
      <LoadedTopPartyDonations
        locale={locale}
        donations={donations}
        sums={sums}
        sum={sum}
      />
    </>
  );
};

interface YearsOverviewElectionResultsProps {
  parties: Party[];
  ssrStats: PartySumsStats;
  election: ElectionRecord;
  source: CountryElectionResults["source"];
}

export const YearsOverviewElectionResults = ({
  parties,
  ssrStats,
  election,
  source,
}: YearsOverviewElectionResultsProps) => {
  const countryConfig = useRequiredCountryConfig();
  const t = useTranslations();
  const locale = useLocale();
  const browserBasedLocale = useBrowserBasedLocale();

  const {
    state: { activeYears },
  } = useRouteDonationsContext();

  const compute = useCallback(
    ({ donations, activeFilters }: RouteDonationsContextValue["state"]) =>
      sumDonationsByParty(
        donations,
        parties.filter((party) =>
          activeFilters.activePartyIds.has(party[PartyField.Id]),
        ),
      ),
    [parties],
  );
  const { sum, sums } = useRouteStats(ssrStats, compute);

  const rows = useMemo(
    () => computeDonationVsVoteShare(sums, sum, election),
    [sums, sum, election],
  );

  const partyIdByKey = useMemo(
    () =>
      new Map(
        parties.map((p) => [p[PartyField.Id] as string, p[PartyField.Id]]),
      ),
    [parties],
  );

  const { topAbove, topBelow } = useMemo(() => {
    let above: (typeof rows)[number] | undefined;
    let below: (typeof rows)[number] | undefined;
    let maxAbove = 1;
    let maxBelow = 1;

    for (const row of rows) {
      const gap = row.donationShare - row.voteShare;
      if (gap >= maxAbove) {
        maxAbove = gap;
        above = row;
      }
      if (-gap >= maxBelow) {
        maxBelow = -gap;
        below = row;
      }
    }

    return { topAbove: above, topBelow: below };
  }, [rows]);

  if (rows.length === 0) return null;

  const minSum = formatCompactCountryCurrency(
    browserBasedLocale,
    countryConfig.minPublicDonationAmount,
    countryConfig,
  );
  const yearsRange = formatYearsRange(activeYears);
  const abovePartyId = topAbove
    ? partyIdByKey.get(topAbove.partyId)
    : undefined;
  const belowPartyId = topBelow
    ? partyIdByKey.get(topBelow.partyId)
    : undefined;

  return (
    <ArticleSectionWrapper id={"sec-election-results"}>
      <ArticleSectionOneColumns>
        <ArticleSectionColumn>
          <ArticleSectionTitle
            as={"h2"}
            id={"sec-election-results"}
            title={t("overview.election_results.title", {
              election: election.name,
            })}
            tocTitle={t("overview.election_results.toc_title")}
          />
          <p className="mb-6">
            <Translation
              t={t}
              translationId={"overview.election_results.summary"}
              variables={{
                years: yearsRange,
                minSum,
                election: election.name,
                source: (
                  <ExternalTextLink href={source.url}>
                    {source.name}
                  </ExternalTextLink>
                ),
              }}
            />
            {topAbove && topBelow && abovePartyId && belowPartyId ? (
              <>
                {" "}
                <Translation
                  t={t}
                  translationId={"overview.election_results.summary_highlight"}
                  variables={{
                    aboveParty: (
                      <TextPartyLink party={abovePartyId} locale={locale} />
                    ),
                    aboveDonationShare: formatOneFractionPercent(
                      browserBasedLocale,
                      topAbove.donationShare / 100,
                    ),
                    aboveVoteShare: formatOneFractionPercent(
                      browserBasedLocale,
                      topAbove.voteShare / 100,
                    ),
                    belowParty: (
                      <TextPartyLink party={belowPartyId} locale={locale} />
                    ),
                    belowDonationShare: formatOneFractionPercent(
                      browserBasedLocale,
                      topBelow.donationShare / 100,
                    ),
                    belowVoteShare: formatOneFractionPercent(
                      browserBasedLocale,
                      topBelow.voteShare / 100,
                    ),
                  }}
                />
              </>
            ) : null}
          </p>
          <ElectionResultsComparisonChart
            title={t("overview.election_results.chart_title", {
              election: election.name,
            })}
            subtitle={t("overview.election_results.chart_subtitle", {
              minSum,
              years: yearsRange,
              election: election.name,
            })}
            years={activeYears}
            rows={rows}
            source={source}
          />
        </ArticleSectionColumn>
      </ArticleSectionOneColumns>
    </ArticleSectionWrapper>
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
