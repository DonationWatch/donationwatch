import type { CountryConfig } from "@donationwatch/core/types/country-config";
import type { PartyElectionResult } from "@donationwatch/core/types/election-results";
import type { ElectionCycle } from "@donationwatch/core/utils/election-cycles";
import type { BrowserBasedLocale } from "@donationwatch/core/utils/locales";
import type { EChartsOption, LineSeriesOption } from "echarts";

import {
  ELECTION_CYCLE_FINAL_DAYS,
  cycleSumAt,
  finalStretchSum,
} from "@donationwatch/core/utils/election-cycles";
import {
  formatCompactCountryCurrency,
  formatOneFractionPercent,
} from "@donationwatch/core/utils/formatter";

import { renderSeriesTableTooltip } from "./tooltip-html";

const YEAR_DAYS = 365;
const NO_VALUE = "–";

export interface ElectionCycleColors {
  /** Most recent completed cycle. */
  latest: string;
  /** Cycle in progress. */
  current: string;
  /** Older cycles, oldest (faintest) first. */
  older: string[];
  axisLabel: string;
  splitLine: string;
  finalStretch: string;
}

export interface ElectionCycleLabels {
  /** Series name for a completed cycle. */
  cycle: (year: string) => string;
  current: string;
  electionDay: string;
  yearsBefore: (years: number) => string;
  /** Tooltip heading for the hovered point in time. */
  daysBefore: (days: number) => string;
  /** Tooltip column: cumulative sum at the hovered point in time. */
  byThen: string;
  /** Tooltip column: sum of the whole cycle. */
  wholeCycle: string;
  /** Tooltip column: sum of the final stretch of each cycle. */
  finalStretchColumn: string;
  /** Label of the shaded final stretch of the latest cycle. */
  finalStretch: (formattedSum: string, year: string) => string;
}

const olderColor = (colors: string[], indexFromLatest: number) =>
  colors[Math.max(0, colors.length - indexFromLatest)] ?? colors[0];

/**
 * Cumulative disclosed donations per election cycle, aligned on election day:
 * brand color for the last election, an accent for the cycle in progress and
 * neutral grays for older cycles.
 */
export function buildElectionCycleOption({
  cycles,
  colors,
  labels,
  backgroundColor,
  locale,
  country,
  isMobile,
  electionResultsByYear,
}: {
  cycles: ElectionCycle[];
  colors: ElectionCycleColors;
  labels: ElectionCycleLabels;
  backgroundColor: string;
  locale: BrowserBasedLocale;
  country: CountryConfig;
  isMobile: boolean;
  electionResultsByYear?: Record<string, PartyElectionResult>;
}): EChartsOption {
  const money = (v: number) => formatCompactCountryCurrency(locale, v, country);
  const completed = cycles.filter((c) => !c.isCurrent);
  const latest = completed.at(-1);
  const maxDays = Math.max(...cycles.map((c) => c.lengthDays));

  const colorOf = (cycle: ElectionCycle) =>
    cycle.isCurrent
      ? colors.current
      : cycle === latest
        ? colors.latest
        : olderColor(
            colors.older,
            completed.length - 1 - completed.indexOf(cycle),
          );
  const nameOf = (cycle: ElectionCycle) =>
    cycle.isCurrent ? labels.current : labels.cycle(cycle.year);

  // Shorten completed cycle labels on mobile so the vote share fits cleanly
  const tooltipLabelOf = (cycle: ElectionCycle) =>
    cycle.isCurrent
      ? labels.current
      : isMobile
        ? cycle.year
        : labels.cycle(cycle.year);
  const voteShareOf = (cycle: ElectionCycle) => {
    if (cycle.isCurrent) return undefined;
    const result = electionResultsByYear?.[cycle.year];
    return result
      ? formatOneFractionPercent(locale, result.voteShare / 100)
      : undefined;
  };

  // The whole-cycle column is left out on small screens, where the line ends
  // show those totals and the tooltip must fit a phone-width chart
  const tooltipColumns = (days: number) => [
    {
      label: labels.byThen,
      value: (cycle: ElectionCycle) => {
        // The cycle had not started yet, or for the current one: is still ahead
        const lastDays = cycle.points.at(-1)?.[0] ?? 0;
        const outside =
          days > cycle.lengthDays || (cycle.isCurrent && days < lastDays);
        return outside ? NO_VALUE : money(cycleSumAt(cycle, days));
      },
    },
    ...(isMobile
      ? []
      : [
          {
            label: labels.wholeCycle,
            value: (cycle: ElectionCycle) => completedOnly(cycle, cycle.sum),
          },
        ]),
    {
      label: labels.finalStretchColumn,
      value: (cycle: ElectionCycle) =>
        completedOnly(cycle, finalStretchSum(cycle)),
    },
  ];
  const completedOnly = (cycle: ElectionCycle, value: number) =>
    cycle.isCurrent ? NO_VALUE : money(value);

  const series: LineSeriesOption[] = cycles.map((cycle) => {
    const isLatest = cycle === latest;
    const strong = cycle.isCurrent || isLatest;
    const color = colorOf(cycle);
    const name = nameOf(cycle);

    return {
      id: cycle.year,
      name,
      type: "line",
      step: "end",
      showSymbol: false,
      color,
      z: strong ? 3 : 2,
      lineStyle: { width: strong ? 2.5 : 1.5 },
      endLabel: {
        show: !isMobile,
        formatter: cycle.isCurrent ? labels.current : cycle.year,
        // The current line ends mid-chart, so its label sits above the line end
        offset: cycle.isCurrent ? [0, -14] : [44, 0],
        color,
        fontSize: 12,
        fontWeight: strong ? "bold" : "normal",
      },
      markArea: isLatest
        ? {
            silent: true,
            itemStyle: { color: colors.finalStretch },
            // Above the plot, ending at the band's right edge, so no line
            // runs through the text
            label: {
              show: !isMobile,
              position: ["100%", -6],
              align: "right",
              verticalAlign: "bottom",
              color: colors.axisLabel,
              fontSize: 12,
              lineHeight: 15,
              formatter: labels.finalStretch(
                money(finalStretchSum(cycle)),
                cycle.year,
              ),
            },
            data: [[{ xAxis: ELECTION_CYCLE_FINAL_DAYS }, { xAxis: 0 }]],
          }
        : undefined,
      data: cycle.points,
    };
  });

  return {
    backgroundColor,
    animation: false,
    grid: {
      left: 64,
      right: isMobile ? 16 : 70,
      // Desktop room above the plot holds the two-line final-stretch label
      top: 48,
      bottom: 30,
    },
    // End labels need room on the right, so small screens get a legend instead
    legend: isMobile ? { top: 0, type: "scroll" } : undefined,
    // One row per cycle at the hovered point in time, newest first, so the
    // cycles can be compared at the same distance to election day
    tooltip: {
      trigger: "axis",
      confine: true,
      axisPointer: { type: "line", lineStyle: { color: colors.axisLabel } },
      formatter: (params) => {
        // Axis-trigger params carry the hovered x value as `axisValue`
        const [p] = [params].flat() as { axisValue?: number }[];
        const days = Math.max(0, Math.round(Number(p?.axisValue ?? 0)));
        const columns = tooltipColumns(days);
        return renderSeriesTableTooltip(
          days === 0 ? labels.electionDay : labels.daysBefore(days),
          cycles.toReversed().map((cycle) => ({
            color: colorOf(cycle),
            label: tooltipLabelOf(cycle),
            sublabel: voteShareOf(cycle),
            cells: columns.map(({ value }) => value(cycle)),
          })),
          undefined,
          columns.map(({ label }) => label),
        );
      },
    },
    xAxis: {
      type: "value",
      inverse: true,
      min: 0,
      max: maxDays,
      interval: YEAR_DAYS,
      splitLine: { show: false },
      axisLabel: {
        color: colors.axisLabel,
        // The axis ends at the longest cycle; only whole years get a label,
        // and only every second year on small screens
        formatter: (v: number) =>
          v === 0
            ? labels.electionDay
            : v % (isMobile ? 2 * YEAR_DAYS : YEAR_DAYS)
              ? ""
              : labels.yearsBefore(v / YEAR_DAYS),
      },
    },
    yAxis: {
      type: "value",
      // The inverse x axis would otherwise draw this axis at election day
      axisLine: { show: false },
      axisTick: { show: false },
      splitLine: { lineStyle: { color: colors.splitLine } },
      axisLabel: {
        color: colors.axisLabel,
        formatter: (v: number) => money(v),
      },
    },
    series,
  };
}
