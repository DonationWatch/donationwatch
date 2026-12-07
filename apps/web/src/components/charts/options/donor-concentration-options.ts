import type { CountryConfig } from "@donationwatch/core/types/country-config";
import type { DonorConcentration } from "@donationwatch/core/utils/donor-insights";
import type { BrowserBasedLocale } from "@donationwatch/core/utils/locales";
import type { EChartsOption } from "echarts";

import {
  formatCompactCountryCurrency,
  formatPercentFormat,
} from "@donationwatch/core/utils/formatter";

import { buildHorizontalLegend, buildStandardCartesianGrid } from "./shared";
import { renderTitleLinesTooltip } from "./tooltip-html";

export {
  computeDonorConcentration,
  donorsForHalf,
  summarizeDonorConcentration,
  topDonorShare,
  type DonorConcentration,
  type DonorConcentrationSummary,
} from "@donationwatch/core/utils/donor-insights";

const sumOf = (donors: { sum: number }[]) =>
  donors.reduce((acc, d) => acc + d.sum, 0);

export const PARETO_TOP_DONORS = 20;

export interface DonorParetoColors {
  donor: string;
  unnamed: string;
  share: string;
  half: string;
}

export interface DonorParetoLabels {
  amount: string;
  share: string;
  donorRank: string;
  otherDonors: (count: number) => string;
  unnamed: string;
  shareUpToHere: (formattedShare: string) => string;
}

export function buildDonorParetoOption({
  concentration: c,
  colors,
  labels,
  backgroundColor,
  locale,
  country,
  isMobile,
}: {
  concentration: DonorConcentration;
  colors: DonorParetoColors;
  labels: DonorParetoLabels;
  backgroundColor: string;
  locale: BrowserBasedLocale;
  country: CountryConfig;
  isMobile: boolean;
}): EChartsOption {
  const top = c.donors.slice(0, PARETO_TOP_DONORS);
  const otherCount = c.donors.length - top.length;
  const otherSum = sumOf(c.donors.slice(PARETO_TOP_DONORS));
  const bars = [
    ...top.map((d) => ({
      name: d.name,
      value: d.sum,
      color: colors.donor,
      opacity: 1,
    })),
    // All other named donors: the party color, lighter
    ...(otherSum
      ? [
          {
            name: labels.otherDonors(otherCount),
            value: otherSum,
            color: colors.donor,
            opacity: 0.35,
          },
        ]
      : []),
    ...(c.unnamedSum
      ? [
          {
            name: labels.unnamed,
            value: c.unnamedSum,
            color: colors.unnamed,
            opacity: 1,
          },
        ]
      : []),
  ];
  const cumulative = bars.reduce<number[]>((acc, b) => {
    acc.push((acc.at(-1) ?? 0) + (c.total ? (b.value / c.total) * 100 : 0));
    return acc;
  }, []);

  return {
    grid: buildStandardCartesianGrid(isMobile),
    backgroundColor,
    legend: buildHorizontalLegend([labels.amount, labels.share], isMobile),
    tooltip: {
      confine: true,
      trigger: "axis",
      axisPointer: { type: "shadow" },
      formatter: (params) => {
        const first = Array.isArray(params) ? params[0] : params;
        const i = first?.dataIndex ?? 0;
        const b = bars[i];
        if (!b) return "";
        const share = c.total ? b.value / c.total : 0;
        return renderTitleLinesTooltip(b.name, [
          `${formatCompactCountryCurrency(locale, b.value, country)} (${formatPercentFormat(locale, share)})`,
          labels.shareUpToHere(
            formatPercentFormat(locale, (cumulative[i] ?? 0) / 100),
          ),
        ]);
      },
    },
    xAxis: {
      type: "category",
      // Only the named top donors get a rank
      data: bars.map((_, i) => (i < top.length ? String(i + 1) : "")),
      name: isMobile ? undefined : labels.donorRank,
      nameLocation: "middle",
      nameGap: 28,
    },
    yAxis: [
      {
        type: "value",
        axisLabel: {
          formatter: (v: number) =>
            formatCompactCountryCurrency(locale, v, country),
        },
      },
      {
        type: "value",
        min: 0,
        max: 100,
        // 25% steps so the dashed 50% line sits on a labeled tick
        interval: 25,
        axisLabel: {
          formatter: (v: number) => formatPercentFormat(locale, v / 100),
        },
        splitLine: { show: false },
      },
    ],
    series: [
      {
        type: "bar",
        name: labels.amount,
        color: colors.donor,
        data: bars.map((b) => ({
          value: b.value,
          itemStyle: { color: b.color, opacity: b.opacity },
        })),
      },
      {
        type: "line",
        name: labels.share,
        yAxisIndex: 1,
        smooth: true,
        symbolSize: isMobile ? 3 : 5,
        color: colors.share,
        data: cumulative,
        markLine: {
          silent: true,
          symbol: "none",
          lineStyle: { type: "dashed", color: colors.half },
          label: { show: false },
          data: [{ yAxis: 50 }],
        },
      },
    ],
  };
}
