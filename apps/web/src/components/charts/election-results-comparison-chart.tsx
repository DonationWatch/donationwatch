"use client";

import type { CountryElectionResults } from "@donationwatch/core/types/election-results";
import type { DonationVsVoteRow } from "@donationwatch/core/utils/election-results";

import { PartyField } from "@donationwatch/core/types/party";
import {
  formatCompactCountryCurrency,
  formatOneFractionPercent,
} from "@donationwatch/core/utils/formatter";
import { useLocale } from "next-intl";
import { useMemo } from "react";

import { useExpandableCardContext } from "@/components/layout/expandable-card";
import { TextPartyLink } from "@/components/parties/text-party-link";
import {
  findParty,
  usePartiesMap,
  useRequiredCountryConfig,
} from "@/components/providers/country-provider";
import { useBrowserBasedLocale } from "@/hooks/use-browser-based-locale";
import { useChart } from "@/hooks/use-chart";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";

import { ChartCard } from "./expandable-react-echart";
import { buildElectionResultsComparisonOption } from "./options/election-results-comparison-options";

interface ElectionResultsComparisonChartProps {
  title: string;
  subtitle: string;
  years: string[];
  rows: DonationVsVoteRow[];
  source: CountryElectionResults["source"];
}

export const ElectionResultsComparisonChart = ({
  title,
  subtitle,
  years,
  rows,
  source,
}: ElectionResultsComparisonChartProps) => {
  const country = useRequiredCountryConfig();
  const partiesMap = usePartiesMap();
  const urlLocale = useLocale();
  const locale = useBrowserBasedLocale();
  const t = useTranslations("overview.election_results");
  const { backgroundColor, isDark, isMobile } = useChart();

  const sortedRows = useMemo(
    () =>
      rows.toSorted(
        (a, b) =>
          b.voteShare - a.voteShare || b.donationShare - a.donationShare,
      ),
    [rows],
  );

  if (rows.length === 0) return null;

  const option = buildElectionResultsComparisonOption({
    rows,
    partiesMap,
    colors: isDark
      ? {
          label: "#fafafa",
          axisLabel: "#9f9fa9",
          splitLine: "#3f3f46",
          parityLine: "#71717a",
        }
      : {
          label: "#09090b",
          axisLabel: "#71717b",
          splitLine: "#e4e4e7",
          parityLine: "#a1a1aa",
        },
    labels: {
      donationShareSeries: t("chart.donation_share"),
      voteShareSeries: t("chart.vote_share"),
      parity: t("chart.parity"),
      seats: (count, formattedCount) =>
        t("chart.seats", { count, formattedCount }),
      noSeats: t("chart.no_seats"),
    },
    backgroundColor,
    locale,
    country,
    isMobile,
  });

  const sourceNote = source.ballot
    ? t("source_note_ballot", {
        source: source.name,
        ballot: source.ballot,
      })
    : t("source_note", { source: source.name });

  return (
    <ChartCard.Provider years={years} title={title}>
      <ChartCard.Frame className="h-auto">
        <ChartCard.Header subtitle={subtitle}>
          <ChartCard.ExpandTool />
        </ChartCard.Header>

        <ElectionResultsChartBody
          isMobile={isMobile}
          option={option}
          sortedRows={sortedRows}
          partiesMap={partiesMap}
          urlLocale={urlLocale}
          locale={locale}
          country={country}
        />

        <ChartCard.Footer>
          <ChartCard.FooterNote>{sourceNote}</ChartCard.FooterNote>
        </ChartCard.Footer>
      </ChartCard.Frame>
    </ChartCard.Provider>
  );
};

interface ElectionResultsChartBodyProps {
  isMobile: boolean;
  option: ReturnType<typeof buildElectionResultsComparisonOption>;
  sortedRows: DonationVsVoteRow[];
  partiesMap: ReturnType<typeof usePartiesMap>;
  urlLocale: ReturnType<typeof useLocale>;
  locale: ReturnType<typeof useBrowserBasedLocale>;
  country: ReturnType<typeof useRequiredCountryConfig>;
}

const ElectionResultsChartBody = ({
  isMobile,
  option,
  sortedRows,
  partiesMap,
  urlLocale,
  locale,
  country,
}: ElectionResultsChartBodyProps) => {
  const {
    state: { isExpanded },
  } = useExpandableCardContext();
  const t = useTranslations("overview.election_results");

  return (
    <div
      className={
        isExpanded
          ? "flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 pb-2 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(340px,460px)] lg:overflow-hidden"
          : "grid items-start gap-4 px-4 pb-2 lg:grid-cols-[360px_1fr]"
      }
    >
      {/* Left: Squared ECharts parity scatter (true 45° diagonal) */}
      <div
        className={
          isExpanded
            ? "flex min-h-[340px] w-full flex-1 items-center justify-center lg:h-full lg:min-h-0"
            : "mx-auto w-full max-w-[360px]"
        }
      >
        <div
          className={
            isExpanded
              ? "flex aspect-square h-full max-w-full flex-col"
              : "w-full"
          }
        >
          <ChartCard.Canvas
            height={isMobile ? 340 : 360}
            heightMode="fixed"
            feature="scatter"
            option={option}
          />
        </div>
      </div>

      {/* Right: Share-vs-share breakdown sorted by official vote share */}
      <div
        className={
          isExpanded
            ? "border-border @container flex min-h-0 flex-col lg:h-full lg:border-l lg:pl-5"
            : "border-border @container min-w-0 lg:border-l lg:pl-5"
        }
      >
        <div
          role="region"
          aria-label={t("chart.table_title")}
          tabIndex={0}
          className={
            isExpanded
              ? "min-h-0 flex-1 scrollbar-gutter-stable overflow-x-auto lg:overflow-y-auto"
              : "scrollbar-gutter-stable overflow-x-auto lg:max-h-[360px] lg:overflow-y-auto"
          }
        >
          <table className="w-full text-sm tabular-nums">
            <thead className="sticky top-0 z-10 bg-white dark:bg-zinc-900">
              <tr className="border-border text-muted-foreground border-b">
                <th scope="col" className="py-1.5 pr-2 text-left font-medium">
                  {t("chart.party")}
                </th>
                <th
                  scope="col"
                  className="hidden px-2 py-1.5 text-right font-medium whitespace-nowrap @[400px]:table-cell"
                >
                  {t("chart.donations")}
                </th>
                <th
                  scope="col"
                  className="px-2 py-1.5 text-right font-medium whitespace-nowrap"
                >
                  {t("chart.donation_share_short")}
                </th>
                <th
                  scope="col"
                  className="py-1.5 pr-3 pl-2 text-right font-medium whitespace-nowrap"
                >
                  {t("chart.vote_share_short")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-border divide-y">
              {sortedRows.map((row) => {
                const party = findParty(partiesMap, row.partyId);
                const donationsFormatted = formatCompactCountryCurrency(
                  locale,
                  row.donationSum,
                  country,
                );
                return (
                  <tr
                    key={row.partyId}
                    title={donationsFormatted}
                    className="hover:bg-muted/40 transition-colors"
                  >
                    <td className="max-w-[140px] truncate py-1.5 pr-2">
                      {party ? (
                        <TextPartyLink
                          party={party[PartyField.Id]}
                          locale={urlLocale}
                        />
                      ) : (
                        row.partyId
                      )}
                    </td>
                    <td className="text-muted-foreground hidden px-2 py-1.5 text-right whitespace-nowrap @[400px]:table-cell">
                      {donationsFormatted}
                    </td>
                    <td className="px-2 py-1.5 text-right whitespace-nowrap">
                      {formatOneFractionPercent(
                        locale,
                        row.donationShare / 100,
                      )}
                    </td>
                    <td className="py-1.5 pr-3 pl-2 text-right font-semibold whitespace-nowrap">
                      {formatOneFractionPercent(locale, row.voteShare / 100)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
