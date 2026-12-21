import type { CountryConfig } from "@donationwatch/core/types/country-config";
import type { Party } from "@donationwatch/core/types/party";
import type { DonationVsVoteRow } from "@donationwatch/core/utils/election-results";
import type { BrowserBasedLocale } from "@donationwatch/core/utils/locales";
import type { EChartsOption, ScatterSeriesOption } from "echarts";

import { PartyField } from "@donationwatch/core/types/party";
import {
  formatCompactCountryCurrency,
  formatNumber,
  formatOneFractionPercent,
} from "@donationwatch/core/utils/formatter";
import { escapeHtml } from "@donationwatch/core/utils/string";

import { renderPartyDotHeader, renderTooltipCard } from "./tooltip-html";

export interface ElectionResultsComparisonColors {
  label: string;
  axisLabel: string;
  splitLine: string;
  parityLine: string;
}

export interface ElectionResultsComparisonLabels {
  donationShareSeries: string;
  voteShareSeries: string;
  parity: string;
  seats: (count: number, formattedCount: string) => string;
  noSeats: string;
}

/**
 * Shared upper bound for both axes (rounded up to a multiple of 5%, minimum 10%)
 * so the 1:1 parity diagonal always runs corner-to-corner at 45°.
 */
export const electionResultsAxisMax = (rows: readonly DonationVsVoteRow[]) => {
  const rawMax = Math.max(
    ...rows.flatMap((row) => [row.voteShare, row.donationShare]),
    10,
  );
  return Math.ceil(rawMax / 5) * 5;
};

/**
 * Fixed-height squared scatter plot comparing each party's official vote share
 * (X) against its share of disclosed donations (Y), with a 1:1 parity diagonal.
 */
export function buildElectionResultsComparisonOption({
  rows,
  partiesMap,
  colors,
  labels,
  backgroundColor,
  locale,
  country,
  isMobile,
}: {
  rows: DonationVsVoteRow[];
  partiesMap: Record<string, Party>;
  colors: ElectionResultsComparisonColors;
  labels: ElectionResultsComparisonLabels;
  backgroundColor: string;
  locale: BrowserBasedLocale;
  country: CountryConfig;
  isMobile: boolean;
}): EChartsOption {
  const maxAxis = electionResultsAxisMax(rows);
  const percent = (value: number) =>
    formatOneFractionPercent(locale, value / 100);

  const scatterSeries: ScatterSeriesOption = {
    type: "scatter",
    symbolSize: isMobile ? 11 : 13,
    label: {
      formatter: "{b}",
      color: colors.label,
      fontSize: 11,
      distance: 6,
    },
    labelLayout: {
      hideOverlap: true,
    },
    emphasis: {
      scale: 1.35,
      label: {
        show: true,
        fontWeight: 600,
      },
    },
    data: rows.map((row) => {
      const party = partiesMap[row.partyId];
      const partyLabel = party?.[PartyField.Short] ?? row.partyId;
      const partyColor = party?.[PartyField.Color] ?? colors.axisLabel;
      const voteShare = Math.round(row.voteShare * 10) / 10;
      const donationShare = Math.round(row.donationShare * 10) / 10;

      return {
        name: partyLabel,
        value: [voteShare, donationShare],
        itemStyle: {
          color: partyColor,
          borderColor: backgroundColor,
          borderWidth: 2,
        },
        label: {
          show: row.voteShare >= 4 || row.donationShare >= 4,
          position: row.voteShare > maxAxis * 0.8 ? "left" : "right",
        },
      };
    }),
    markLine: {
      silent: true,
      symbol: "none",
      lineStyle: {
        color: colors.parityLine,
        type: "dashed",
        width: 1.5,
      },
      label: {
        show: true,
        position: "insideEndTop",
        formatter: labels.parity,
        color: colors.axisLabel,
        fontSize: 11,
      },
      data: [[{ coord: [0, 0] }, { coord: [maxAxis, maxAxis] }]],
    },
  };

  return {
    backgroundColor,
    animation: false,
    grid: {
      left: 56,
      right: 20,
      top: 20,
      bottom: 44,
    },
    tooltip: {
      trigger: "item",
      confine: true,
      formatter: (params) => {
        const [first] = [params].flat() as { dataIndex?: number }[];
        const row =
          first?.dataIndex !== undefined ? rows[first.dataIndex] : undefined;
        if (!row) return "";

        const party = partiesMap[row.partyId];
        const partyLabel = party?.[PartyField.Short] ?? row.partyId;
        const partyColor = party?.[PartyField.Color] ?? colors.axisLabel;
        const header = renderPartyDotHeader(
          partyColor,
          escapeHtml(partyLabel),
          { className: "mb-1", withBorder: true },
        );

        const detailRows: [string, string][] = [
          [
            labels.donationShareSeries,
            `${percent(row.donationShare)} (${formatCompactCountryCurrency(locale, row.donationSum, country)})`,
          ],
          [
            labels.voteShareSeries,
            row.seats !== undefined
              ? `${percent(row.voteShare)} (${
                  row.seats > 0
                    ? labels.seats(row.seats, formatNumber(locale, row.seats))
                    : labels.noSeats
                })`
              : percent(row.voteShare),
          ],
        ];

        const table = detailRows
          .map(
            ([label, value]) =>
              `<tr><td class="pr-3 text-xs opacity-75">${escapeHtml(label)}</td><td class="text-right whitespace-nowrap tabular-nums">${escapeHtml(value)}</td></tr>`,
          )
          .join("");

        return renderTooltipCard(`${header}<table>${table}</table>`, "wide");
      },
    },
    xAxis: {
      type: "value",
      min: 0,
      max: maxAxis,
      name: labels.voteShareSeries,
      nameLocation: "middle",
      nameGap: 28,
      nameTextStyle: { color: colors.axisLabel, fontSize: 12 },
      splitLine: { lineStyle: { color: colors.splitLine } },
      axisLine: { lineStyle: { color: colors.splitLine } },
      axisTick: { show: false },
      axisLabel: {
        color: colors.axisLabel,
        formatter: (value: number) =>
          formatOneFractionPercent(locale, value / 100),
      },
    },
    yAxis: {
      type: "value",
      min: 0,
      max: maxAxis,
      name: labels.donationShareSeries,
      nameLocation: "middle",
      nameGap: 42,
      nameTextStyle: { color: colors.axisLabel, fontSize: 12 },
      splitLine: { lineStyle: { color: colors.splitLine } },
      axisLine: { lineStyle: { color: colors.splitLine } },
      axisTick: { show: false },
      axisLabel: {
        color: colors.axisLabel,
        formatter: (value: number) =>
          formatOneFractionPercent(locale, value / 100),
      },
    },
    series: [scatterSeries],
  };
}
