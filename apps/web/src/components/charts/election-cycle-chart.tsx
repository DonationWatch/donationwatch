"use client";

import type { PartyElectionResult } from "@donationwatch/core/types/election-results";
import type { ElectionCycle } from "@donationwatch/core/utils/election-cycles";

import { ELECTION_CYCLE_FINAL_DAYS } from "@donationwatch/core/utils/election-cycles";
import { formatNumber } from "@donationwatch/core/utils/formatter";

import { useRequiredCountryConfig } from "@/components/providers/country-provider";
import { useBrowserBasedLocale } from "@/hooks/use-browser-based-locale";
import { resolveCssVarColor, useChart } from "@/hooks/use-chart";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";

import { ChartCard, LoadingChartCard } from "./expandable-react-echart";
import {
  buildElectionCycleOption,
  type ElectionCycleColors,
} from "./options/election-cycle-options";

// Brand indigo for the last election, rose for the cycle in progress and zinc
// for older cycles. Tailwind v4 CSS variables only exist when the site uses
// that utility, so each color includes its hex fallback.
const cycleColors = (isDark: boolean): ElectionCycleColors =>
  isDark
    ? {
        latest: resolveCssVarColor("--color-primary-400", "#818cf8"),
        current: resolveCssVarColor("--color-rose-400", "#ff637e"),
        older: ["#52525c", "#71717b", "#9f9fa9"],
        axisLabel: "#9f9fa9",
        splitLine: "#3f3f46",
        finalStretch: "rgba(129, 140, 248, 0.10)",
      }
    : {
        latest: resolveCssVarColor("--color-primary-700", "#4338ca"),
        current: resolveCssVarColor("--color-rose-600", "#ec003f"),
        older: ["#d4d4d8", "#9f9fa9", "#71717b"],
        axisLabel: "#71717b",
        splitLine: "#e4e4e7",
        finalStretch: "rgba(67, 56, 202, 0.06)",
      };

const ELECTION_CYCLE_CHART_HEIGHT = 420;

interface ElectionCycleChartFrameProps {
  title: string;
  subtitle: string;
  years: string[];
  /** Sentence-case notes, one footer part each. */
  footnotes?: readonly string[];
}

export const ElectionCycleChartLoading = ({
  title,
  subtitle,
  years,
  footnotes,
}: ElectionCycleChartFrameProps) => (
  <LoadingChartCard
    height={ELECTION_CYCLE_CHART_HEIGHT}
    heightMode="fixed"
    feature="line"
    title={title}
    subtitle={subtitle}
    years={years}
    footnotes={footnotes}
  />
);

/** Cumulative disclosed donations per election cycle, aligned on election day. */
export const ElectionCycleChart = ({
  title,
  subtitle,
  years,
  footnotes,
  cycles,
  electionResultsByYear,
}: ElectionCycleChartFrameProps & {
  cycles: ElectionCycle[];
  electionResultsByYear?: Record<string, PartyElectionResult>;
}) => {
  const country = useRequiredCountryConfig();
  const locale = useBrowserBasedLocale();
  const t = useTranslations("party.election_cycles.chart");
  const { backgroundColor, isDark, isMobile } = useChart();

  const option = buildElectionCycleOption({
    cycles,
    colors: cycleColors(isDark),
    labels: {
      cycle: (year) => t("cycle", { year }),
      current: t("current"),
      electionDay: t("election_day"),
      yearsBefore: (count) =>
        t("years_before", {
          count,
          formattedCount: formatNumber(locale, count),
        }),
      daysBefore: (count) =>
        t("days_before", {
          count,
          formattedCount: formatNumber(locale, count),
        }),
      byThen: t("by_then"),
      wholeCycle: t("whole_cycle"),
      finalStretchColumn: t("final_stretch_column", {
        count: ELECTION_CYCLE_FINAL_DAYS,
        formattedCount: formatNumber(locale, ELECTION_CYCLE_FINAL_DAYS),
      }),
      finalStretch: (sum, year) =>
        t("final_stretch", {
          count: ELECTION_CYCLE_FINAL_DAYS,
          formattedCount: formatNumber(locale, ELECTION_CYCLE_FINAL_DAYS),
          sum,
          year,
        }),
    },
    backgroundColor,
    locale,
    country,
    isMobile,
    electionResultsByYear,
  });

  return (
    <ChartCard.Provider years={years} title={title}>
      <ChartCard.Frame>
        <ChartCard.Header subtitle={subtitle}>
          <ChartCard.ExpandTool />
        </ChartCard.Header>
        <ChartCard.Canvas
          height={ELECTION_CYCLE_CHART_HEIGHT}
          heightMode="fixed"
          feature="line"
          option={option}
        />
        <ChartCard.Footer>
          {footnotes?.map((note) => (
            <ChartCard.FooterNote key={note}>{note}</ChartCard.FooterNote>
          ))}
        </ChartCard.Footer>
      </ChartCard.Frame>
    </ChartCard.Provider>
  );
};
