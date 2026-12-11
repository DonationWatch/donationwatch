import type { Donation, ReceiverId } from "@donationwatch/core/types/donation";
import type { Party } from "@donationwatch/core/types/party";
import type { BrowserBasedLocale } from "@donationwatch/core/utils/locales";
import type { BarSeriesOption, EChartsOption } from "echarts";
import type { CallbackDataParams } from "echarts/types/dist/shared";

import { DonationField } from "@donationwatch/core/types/donation";
import { PartyField } from "@donationwatch/core/types/party";
import { donationYear } from "@donationwatch/core/utils/date";
import {
  formatCountryCurrency,
  formatMonthYear,
  formatNumber,
  formatTwoDigitDate,
  formatYear,
} from "@donationwatch/core/utils/formatter";

import {
  DAY_MS,
  type DonationChartBaseInput,
  buildCurrencyYAxis,
  buildElectionMarkLineSeries,
  buildSharedAxisPointer,
  buildSharedDataZoom,
  buildTimeXAxis,
  filterScopedDonations,
  resolveDonationScope,
} from "./shared";

export type DonationPerMonthResolution = "month" | "year";

export interface DonationPerMonthBarInput extends Omit<
  DonationChartBaseInput,
  "parties" | "years"
> {
  years: string[];
  parties: Party[];
  isDark: boolean;
  limitToFirstDateYear?: boolean;
  resolution?: DonationPerMonthResolution;
}

export function buildDonationPerMonthBarOption({
  donations,
  years,
  parties,
  partiesMap,
  country,
  locale,
  backgroundColor,
  isMobile,
  isDark,
  limitToFirstDateYear,
  resolution = "month",
}: DonationPerMonthBarInput): EChartsOption {
  const leftmostYear = limitToFirstDateYear
    ? donations[0][DonationField.Date].substring(0, 4)
    : years.at(0)!;
  const rightmostYear = years.at(-1)!;
  const yearsCount = years.length;

  const monthYearData: Record<string, Record<string, number>> = {};
  const yearsSet = new Set<string>(years);
  const partiesSet = new Set<string>(parties.map((p) => p[PartyField.Id]));
  const partySums: Record<string, number> = {};

  for (const donation of donations) {
    if (
      donation[DonationField.Date] === donationYear(donation) &&
      resolution === "month"
    ) {
      throw new Error("Donation date is only year but resolution is month");
    }
    if (!yearsSet.has(donationYear(donation))) continue;
    if (!partiesSet.has(donation[DonationField.Receiver])) continue;

    const timeKey =
      resolution === "year"
        ? donationYear(donation)
        : donation[DonationField.Date].substring(0, 7);

    monthYearData[timeKey] ??= {};
    monthYearData[timeKey][donation[DonationField.Receiver]] =
      (monthYearData[timeKey][donation[DonationField.Receiver]] ?? 0) +
      donation[DonationField.Amount];

    partySums[donation[DonationField.Receiver]] =
      (partySums[donation[DonationField.Receiver]] ?? 0) +
      donation[DonationField.Amount];
  }

  const sortedParties = parties.toSorted(
    (a, b) =>
      (partySums[b[PartyField.Id]] ?? 0) - (partySums[a[PartyField.Id]] ?? 0),
  );

  const partyLines: BarSeriesOption[] = sortedParties.map((party) => {
    for (let i = 0; i < yearsCount; i++) {
      const year = years.at(i)!;

      if (resolution === "year") {
        monthYearData[year] ??= {};
        monthYearData[year][party[PartyField.Id]] ??= 0;
      } else {
        for (let month = 1; month <= 12; month++) {
          const monthYear = `${year}-${month.toString().padStart(2, "0")}`;
          monthYearData[monthYear] ??= {};
          monthYearData[monthYear][party[PartyField.Id]] ??= 0;
        }
      }
    }

    return {
      name: party[PartyField.Id],
      type: "bar",
      stack: "total",
      color: party[PartyField.Color],
      data: Object.entries(monthYearData).map(([timeKey, partyData]) => {
        // Local midnight, not UTC (`new Date("2024-02")`): the time axis,
        // tooltip and labels all work in local time, and a UTC bar would read
        // as the previous month west of UTC.
        const [year, month = 1] = timeKey.split("-").map(Number);
        const date = new Date(year, month - 1, 1);
        return [date, partyData[party[PartyField.Id]] ?? 0];
      }),
    };
  });

  // ECharts renders a single-month bar excessively wide without an empty next month
  if (resolution === "month") {
    for (const line of partyLines) {
      if (line.data?.length === 1) {
        const datum = line.data.at(0);
        if (!datum) continue;
        const nextMonth = new Date((datum as [Date])[0].getTime());
        nextMonth.setMonth(nextMonth.getMonth() + 1);
        line.data.push([nextMonth, 0]);
      }
    }
  }

  const minValueSpan =
    resolution === "year" ? DAY_MS * 365 * 3 : DAY_MS * 30 * 5;

  return {
    grid: {
      left: 20,
      right: 20,
      top: 80,
      bottom: 60,
      containLabel: true,
    },
    backgroundColor,
    legend: {
      show: true,
      type: "scroll",
      data: sortedParties.map((p) => p[PartyField.Id]),
      top: 20,
      left: "center",
      icon: "rect",
      itemWidth: 14,
      itemHeight: 14,
      align: "left",
      orient: "horizontal",
      padding: [0, 20],
      textStyle: {
        width: 100,
        overflow: "truncate",
      },
      formatter: (partyId) =>
        partiesMap[partyId as ReceiverId][PartyField.Short],
    },
    dataZoom: buildSharedDataZoom(locale, minValueSpan, (value) =>
      resolution === "year"
        ? formatYear(locale, value)
        : formatTwoDigitDate(locale, value),
    ),
    tooltip: {
      confine: true,
      trigger: "axis",
      axisPointer: buildSharedAxisPointer(locale, country, (date) =>
        resolution === "year"
          ? formatYear(locale, date)
          : formatMonthYear(locale, date),
      ),
      formatter(params) {
        if (!Array.isArray(params)) return "";

        const lines: string[] = [];
        let allSum = 0;

        for (const param of params) {
          const [, sum] = param.value as [Date, number];
          if (sum === 0) continue;

          allSum += sum;
          const party = partiesMap[param.seriesName as ReceiverId];
          const marker = typeof param.marker === "string" ? param.marker : "";
          lines.push(
            `${marker} ${party[PartyField.Short]}: ${formatCountryCurrency(locale, sum, country)}`,
          );
        }

        if (!lines.length) return "";

        const date = (params[0].data as [Date])[0];
        const dateLabel =
          resolution === "year"
            ? formatYear(locale, date)
            : formatMonthYear(locale, date);

        return `<div class="mb-1 text-sm leading-none text-grey-500">${dateLabel}</div><div class="font-semibold text-lg">${formatCountryCurrency(locale, allSum, country)}</div>${lines.join("<br/>")}`;
      },
    },
    xAxis: buildTimeXAxis(
      leftmostYear,
      rightmostYear,
      resolution === "year" ? DAY_MS * 365 : DAY_MS * 30,
    ),
    yAxis: buildCurrencyYAxis(locale, country),
    series: [
      ...partyLines,
      buildElectionMarkLineSeries(country, years, isMobile, isDark),
    ],
  };
}

export interface DonorReceiverHistogramInput {
  donations: Donation[];
  partiesMap: Record<ReceiverId, Party>;
  locale: BrowserBasedLocale;
  backgroundColor: string;
  isDark: boolean;
  seriesName: string;
  formatTooltip: (donors: string, parties: string) => string;
  parties?: Party[];
  years?: string[];
}

export function buildDonorReceiverHistogramOption({
  donations,
  partiesMap,
  locale,
  backgroundColor,
  isDark,
  seriesName,
  formatTooltip,
  parties = [],
  years = [],
}: DonorReceiverHistogramInput): {
  option: EChartsOption;
  years: string[];
  buckets: Array<{ receiversCount: number; donorCount: number }>;
} {
  const scope = resolveDonationScope(donations, partiesMap, years, parties);
  const scopedDonations = filterScopedDonations(donations, scope);
  const donorReceivers: Record<string, Set<string>> = {};

  for (const donation of scopedDonations) {
    const donor = donation[DonationField.DonorName];
    donorReceivers[donor] ??= new Set();
    donorReceivers[donor].add(donation[DonationField.Receiver]);
  }

  const bucketCounts: Record<number, number> = {};
  for (const receiversSet of Object.values(donorReceivers)) {
    const receiversCount = receiversSet.size;
    bucketCounts[receiversCount] = (bucketCounts[receiversCount] ?? 0) + 1;
  }

  const bucketKeys = Object.keys(bucketCounts).map(Number);
  if (bucketKeys.length) {
    const minCount = Math.min(...bucketKeys);
    const maxCount = Math.max(...bucketKeys);
    for (let i = minCount; i <= maxCount; i++) {
      bucketCounts[i] ??= 0;
    }
  }

  const buckets = Object.entries(bucketCounts)
    .map(([receiversCount, donorCount]) => ({
      receiversCount: Number(receiversCount),
      donorCount,
    }))
    .toSorted((a, b) => a.receiversCount - b.receiversCount);

  const option: EChartsOption = {
    backgroundColor,
    grid: {
      left: 20,
      right: 40,
      top: 20,
      bottom: 20,
      containLabel: true,
    },
    tooltip: {
      confine: true,
      show: true,
      trigger: "axis",
      formatter: (param) => {
        if (Array.isArray(param) && param[0]) param = param[0];
        if (!param) return "";

        const formatterParam = param as CallbackDataParams;
        const data = (formatterParam.data ?? formatterParam.value) as [
          number,
          number,
        ];

        const receiversCount = data[0] || 0;
        const donorCount = data[1] || 0;

        return formatTooltip(
          formatNumber(locale, donorCount),
          formatNumber(locale, receiversCount),
        );
      },
    },
    xAxis: {
      position: "left",
      type: "category",
    },
    yAxis: [
      {
        position: "left",
        axisLabel: {
          formatter: (value: number) => formatNumber(locale, value),
        },
        minorSplitLine: {
          show: true,
          lineStyle: {
            color: isDark ? "#94a3b8" : "#1e293b",
            width: 0.5,
            type: "dotted",
          },
        },
        splitLine: {
          show: true,
          lineStyle: {
            color: isDark ? "#64748b" : "#94a3b8",
            width: 1,
          },
          interval: (value) => Math.log10(value) % 1 !== 0,
        },
      },
    ],
    series: [
      {
        type: "bar",
        data: buckets.map(({ receiversCount, donorCount }) => [
          receiversCount,
          donorCount,
        ]),
        name: seriesName,
      },
    ],
  };

  return { option, years: scope.years, buckets };
}
