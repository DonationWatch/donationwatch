import type { CountryConfig } from "@donationwatch/core/types/country-config";
import type { DonorChurnYear } from "@donationwatch/core/utils/donor-insights";
import type { BrowserBasedLocale } from "@donationwatch/core/utils/locales";
import type { EChartsOption } from "echarts";

import {
  formatCompactCountryCurrency,
  formatNumber,
} from "@donationwatch/core/utils/formatter";

import { buildHorizontalLegend, buildStandardCartesianGrid } from "./shared";
import { renderSeriesTableTooltip } from "./tooltip-html";

export {
  computeDonorChurn,
  summarizeDonorChurn,
  type DonorChurnSummary,
  type DonorChurnYear,
} from "@donationwatch/core/utils/donor-insights";

export interface DonorChurnColors {
  new: string;
  stayed: string;
  cameBack: string;
  lost: string;
}

export interface DonorChurnLabels {
  new: string;
  stayed: string;
  cameBack: string;
  lost: string;
  incompleteYear: string;
  netChange: (net: number, formattedNet: string) => string;
  lostSum: (formattedSum: string) => string;
}

export function buildDonorChurnOption({
  rows,
  colors,
  labels,
  backgroundColor,
  locale,
  country,
  isMobile,
}: {
  rows: DonorChurnYear[];
  colors: DonorChurnColors;
  labels: DonorChurnLabels;
  backgroundColor: string;
  locale: BrowserBasedLocale;
  country: CountryConfig;
  isMobile: boolean;
}): EChartsOption {
  const money = (v: number) => formatCompactCountryCurrency(locale, v, country);

  // Diagonal hatching marks the incomplete year
  const partialStyle = {
    color: backgroundColor,
    borderColor: colors.lost,
    borderWidth: 1,
    decal: {
      symbol: "rect",
      symbolSize: 1,
      dashArrayX: [1, 0],
      dashArrayY: [2, 3],
      rotation: Math.PI / 4,
      color: colors.lost,
    },
  };

  return {
    grid: buildStandardCartesianGrid(isMobile),
    backgroundColor,
    legend: buildHorizontalLegend(
      [labels.new, labels.cameBack, labels.stayed, labels.lost],
      isMobile,
    ),
    tooltip: {
      confine: true,
      trigger: "axis",
      axisPointer: { type: "shadow" },
      formatter: (params) => {
        const first = Array.isArray(params) ? params[0] : params;
        const r = rows[first?.dataIndex ?? 0];
        if (!r) return "";
        const net = r.newCount + r.cameBackCount - r.lostCount;
        const title = `${r.year}${r.isPartial ? ` (${labels.incompleteYear})` : ""}`;
        return renderSeriesTableTooltip(
          title,
          [
            {
              color: colors.new,
              label: labels.new,
              cells: [formatNumber(locale, r.newCount), money(r.newSum)],
            },
            {
              color: colors.cameBack,
              label: labels.cameBack,
              cells: [
                formatNumber(locale, r.cameBackCount),
                money(r.cameBackSum),
              ],
            },
            {
              color: colors.stayed,
              label: labels.stayed,
              cells: [formatNumber(locale, r.stayedCount), money(r.stayedSum)],
            },
            {
              color: colors.lost,
              label: labels.lost,
              cells: [
                formatNumber(locale, r.lostCount),
                labels.lostSum(money(r.lostSum)),
              ],
            },
          ],
          labels.netChange(
            net,
            `${net > 0 ? "+" : ""}${formatNumber(locale, net)}`,
          ),
        );
      },
    },
    xAxis: {
      type: "category",
      data: rows.map((r) => r.year),
    },
    yAxis: {
      position: "left",
      type: "value",
      axisLabel: {
        formatter: (v: number) => formatNumber(locale, Math.abs(v)),
      },
    },
    series: [
      // Stacking follows series order from the zero line up:
      // stayed, came back, new
      {
        name: labels.stayed,
        type: "bar",
        stack: "gave",
        barCategoryGap: "30%",
        color: colors.stayed,
        emphasis: { disabled: true },
        data: rows.map((r) => r.stayedCount || null),
      },
      {
        name: labels.cameBack,
        type: "bar",
        stack: "gave",
        color: colors.cameBack,
        emphasis: { disabled: true },
        data: rows.map((r) => r.cameBackCount || null),
      },
      {
        name: labels.new,
        type: "bar",
        stack: "gave",
        color: colors.new,
        emphasis: { disabled: true },
        data: rows.map((r) => r.newCount || null),
      },
      {
        name: labels.lost,
        type: "bar",
        stack: "gave",
        color: colors.lost,
        emphasis: { disabled: true },
        // A zero would stack on the positive side and draw a stray border
        data: rows.map((r) => ({
          value: r.lostCount ? -r.lostCount : null,
          itemStyle: r.isPartial ? partialStyle : undefined,
        })),
      },
    ],
  };
}
