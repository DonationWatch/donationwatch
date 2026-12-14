import type { CountryConfig } from "@donationwatch/core/types/country-config";
import type { Donation } from "@donationwatch/core/types/donation";
import type { Party } from "@donationwatch/core/types/party";
import type { BrowserBasedLocale } from "@donationwatch/core/utils/locales";
import type { BarSeriesOption, EChartsOption } from "echarts";

import { DonationField } from "@donationwatch/core/types/donation";
import { DonorType } from "@donationwatch/core/types/donor";
import { PartyField } from "@donationwatch/core/types/party";
import { donorTypeColors } from "@donationwatch/core/utils/color";
import { donationYear } from "@donationwatch/core/utils/date";
import {
  formatCompactCountryCurrency,
  formatPercentFormat,
} from "@donationwatch/core/utils/formatter";
import { sumBy } from "@donationwatch/core/utils/math";

import {
  buildCurrencyYAxis,
  buildHorizontalLegend,
  buildStandardCartesianGrid,
} from "./shared";
import { renderSeriesTableTooltip } from "./tooltip-html";

const STACK = "donorTypes";

export interface DonorTypesPerYearLabels {
  donorType: (type: DonorType) => string;
  incompleteYear: string;
  total: (formattedSum: string) => string;
}

export interface DonorTypesPerYearInput {
  donations: Donation[];
  party: Party;
  labels: DonorTypesPerYearLabels;
  currentYear: string;
  backgroundColor: string;
  locale: BrowserBasedLocale;
  country: CountryConfig;
  isMobile: boolean;
}

/**
 * Stacked bars of a party's donations per calendar year, one series per
 * donor type. The largest donor type overall sits at the bottom of each bar.
 */
export function buildDonorTypesPerYearOption({
  donations,
  party,
  labels,
  currentYear,
  backgroundColor,
  locale,
  country,
  isMobile,
}: DonorTypesPerYearInput): { option: EChartsOption; years: string[] } {
  const partyId = party[PartyField.Id];
  const sums = new Map<DonorType, Map<string, number>>();
  const totals = new Map<DonorType, number>();
  let minYear: number | undefined;
  let maxYear: number | undefined;

  for (const donation of donations) {
    if (donation[DonationField.Receiver] !== partyId) continue;
    const year = Number(donationYear(donation));
    const donorType = donation[DonationField.DonorType] ?? DonorType.Other;
    const amount = donation[DonationField.Amount];

    minYear = minYear === undefined ? year : Math.min(minYear, year);
    maxYear = maxYear === undefined ? year : Math.max(maxYear, year);

    const byYear = sums.get(donorType) ?? new Map<string, number>();
    byYear.set(String(year), (byYear.get(String(year)) ?? 0) + amount);
    sums.set(donorType, byYear);
    totals.set(donorType, (totals.get(donorType) ?? 0) + amount);
  }

  const years: string[] = [];
  if (minYear !== undefined && maxYear !== undefined) {
    for (let year = minYear; year <= maxYear; year++) years.push(String(year));
  }

  const donorTypes = [...totals.entries()]
    .toSorted(([, a], [, b]) => b - a)
    .map(([type]) => type);

  // In donorTypes order: largest donor type first
  const typeColors = [...donorTypeColors(donorTypes)];

  const series: BarSeriesOption[] = typeColors.map(
    ([donorType, color], index) => ({
      name: labels.donorType(donorType),
      type: "bar",
      stack: STACK,
      color,
      ...(index === 0 ? { barCategoryGap: "30%" } : {}),
      emphasis: { focus: "series" },
      data: years.map((year) => sums.get(donorType)?.get(year) || null),
    }),
  );

  return {
    years,
    option: {
      grid: buildStandardCartesianGrid(isMobile),
      backgroundColor,
      legend: buildHorizontalLegend(
        series.map((s) => String(s.name)),
        isMobile,
      ),
      tooltip: {
        confine: true,
        trigger: "axis",
        axisPointer: { type: "shadow" },
        formatter: (params) => {
          const first = Array.isArray(params) ? params[0] : params;
          const year = years[first?.dataIndex ?? 0];
          if (year === undefined) return "";
          const rows = typeColors
            .map(([donorType, color]) => ({
              donorType,
              color,
              sum: sums.get(donorType)?.get(year) ?? 0,
            }))
            .filter(({ sum }) => sum > 0)
            .toSorted((a, b) => b.sum - a.sum);
          const yearSum = sumBy(rows, ({ sum }) => sum);
          const title = `${year}${year >= currentYear ? ` (${labels.incompleteYear})` : ""}`;
          return renderSeriesTableTooltip(
            title,
            rows.map(({ donorType, color, sum }) => ({
              color,
              label: labels.donorType(donorType),
              cells: [
                formatCompactCountryCurrency(locale, sum, country),
                formatPercentFormat(locale, sum / yearSum),
              ],
            })),
            labels.total(
              formatCompactCountryCurrency(locale, yearSum, country),
            ),
          );
        },
      },
      xAxis: { type: "category", data: years },
      yAxis: buildCurrencyYAxis(locale, country),
      series,
    },
  };
}
