import type { ReceiverId } from "@donationwatch/core/types/donation";
import type { Party } from "@donationwatch/core/types/party";
import type { EChartsOption, LineSeriesOption } from "echarts";

import { DonationField } from "@donationwatch/core/types/donation";
import { PartyField } from "@donationwatch/core/types/party";
import { donationYear } from "@donationwatch/core/utils/date";
import {
  formatCountryCurrency,
  formatDonationDate,
} from "@donationwatch/core/utils/formatter";

import {
  DAY_MS,
  type DonationChartBaseInput,
  buildCurrencyYAxis,
  buildElectionMarkLineSeries,
  buildSharedAxisPointer,
  buildSharedDataZoom,
  buildTimeXAxis,
} from "./shared";

type LineDatum = [number | Date, number, string?];

/**
 * Every x position here is a UTC-midnight timestamp (`new Date("2024-05-09")`,
 * `new Date("2024")`), so dates are read back as their UTC calendar day.
 */
const utcDay = (date: number | Date) =>
  new Date(date).toISOString().slice(0, 10);

const SYMBOLS = ["circle", "rect", "triangle", "diamond", "pin", "arrow"];

export const symbolConfiguration = (idx: number) => ({
  symbol: SYMBOLS[idx % SYMBOLS.length],
  symbolRotate: 0,
});

export interface SharedTimeseriesInput extends Omit<
  DonationChartBaseInput,
  "parties" | "years"
> {
  years: string[];
  parties: Party[];
  isDark: boolean;
  now: number;
  limitToFirstDateYear?: boolean;
}

function padPartyLines(
  partyLines: LineSeriesOption[],
  minX: number,
  maxX: number,
  isOngoing: boolean,
  now: number,
) {
  for (const line of partyLines) {
    const data = line.data as LineDatum[];
    data.unshift([minX, 0]);
    const previousValue = data.at(-1)?.[1] ?? 0;
    data.push([isOngoing ? now : maxX, previousValue]);
  }
}

function buildTimeseriesEChartsOption({
  input,
  leftmostYear,
  rightmostYear,
  maxX,
  minValueSpan,
  minInterval,
  partyLines,
  partySums,
  formatLineItem,
  formatTooltipHeader,
}: {
  input: SharedTimeseriesInput;
  leftmostYear: string;
  rightmostYear: string;
  maxX: number;
  minValueSpan: number;
  minInterval: number;
  partyLines: LineSeriesOption[];
  partySums: Record<string, number>;
  formatLineItem: (
    marker: string,
    partyShort: string,
    formattedSum: string,
  ) => string;
  formatTooltipHeader: (date: number | Date) => string;
}): EChartsOption {
  const {
    years,
    parties,
    partiesMap,
    country,
    locale,
    backgroundColor,
    isMobile,
    isDark,
    now,
  } = input;

  return {
    grid: {
      right: 20,
      left: 20,
      top: 80,
      bottom: 60,
      containLabel: true,
    },
    backgroundColor,
    legend: {
      show: true,
      type: "scroll",
      data: parties
        .map((party) => party[PartyField.Id])
        .toSorted((a, b) => (partySums[b] ?? 0) - (partySums[a] ?? 0)),
      top: 20,
      padding: [0, 20],
      orient: "horizontal",
      textStyle: {
        width: 100,
        overflow: "truncate",
      },
      formatter: (partyId) =>
        partiesMap[partyId as ReceiverId][PartyField.Short],
    },
    dataZoom: buildSharedDataZoom(locale, minValueSpan, (value) =>
      formatDonationDate(locale, utcDay(value), "twoDigit"),
    ),
    tooltip: {
      confine: true,
      trigger: "axis",
      axisPointer: buildSharedAxisPointer(locale, country, (date) =>
        formatDonationDate(locale, utcDay(date), "monthYear"),
      ),
      formatter: (params) => {
        if (!Array.isArray(params)) return "";

        const lines: string[] = [];

        for (const param of params) {
          const [timestamp, sum] = param.value as [number, number];
          if (timestamp === now || timestamp === maxX) continue;

          const partyLine = partyLines[param.seriesIndex as number];
          const previousPartyValue =
            (
              partyLine.data![param.dataIndex - 1] as LineDatum | undefined
            )?.[1] ?? 0;
          const delta = sum - previousPartyValue;

          const party = partiesMap[param.seriesName as ReceiverId];
          const marker = typeof param.marker === "string" ? param.marker : "";
          let line = formatLineItem(
            marker,
            party[PartyField.Short],
            formatCountryCurrency(locale, sum, country),
          );

          if (delta > 0) {
            line += ` (+${formatCountryCurrency(locale, delta, country)})`;
          }

          lines.push(line);
        }

        if (!lines.length) return "";

        return `${formatTooltipHeader((params[0].data as LineDatum)[0])}${lines.join("<br/>")}`;
      },
    },
    xAxis: buildTimeXAxis(leftmostYear, rightmostYear, minInterval),
    yAxis: buildCurrencyYAxis(locale, country),
    series: [
      ...partyLines,
      buildElectionMarkLineSeries(country, years, isMobile, isDark),
    ],
  };
}

export function buildDonationSumTimeseriesOption(
  input: SharedTimeseriesInput,
): {
  option: EChartsOption;
  filteredYearDonationCount: number;
  filteredYearDonationSum: number;
} {
  const { donations, years, parties, now, limitToFirstDateYear, locale } =
    input;

  const leftmostYear = limitToFirstDateYear
    ? donations[0][DonationField.Date].substring(0, 4)
    : years.at(0)!;
  const rightmostYear = years.at(-1)!;
  const isOngoing = parseInt(rightmostYear, 10) >= new Date(now).getFullYear();

  const minX = new Date(leftmostYear).getTime();
  const maxX = new Date(`${parseInt(rightmostYear, 10) + 1}`).getTime();

  const partyLines: LineSeriesOption[] = parties.map((party, idx) => ({
    ...symbolConfiguration(idx),
    yAxisIndex: 0,
    name: party[PartyField.Id],
    type: "line",
    step: "end",
    symbolSize: ([timestamp, value]: [number, number]) => {
      if (value === 0) return 0;
      if ((isOngoing && timestamp === now) || maxX === timestamp) return 0;
      return 10;
    },
    color: party[PartyField.Color] ?? undefined,
    data: [],
  }));

  const yearsSet = new Set<string>(years);
  const partyIndexById = new Map<string, number>(
    parties.map((p, idx) => [p[PartyField.Id], idx]),
  );
  const partySums: Record<string, number> = {};
  let filteredYearDonationSum = 0;
  let filteredYearDonationCount = 0;

  for (const donation of donations) {
    if (donation[DonationField.Date] === donationYear(donation)) {
      filteredYearDonationCount++;
      filteredYearDonationSum += donation[DonationField.Amount];
      continue;
    }
    if (!yearsSet.has(donationYear(donation))) continue;

    const receiver = donation[DonationField.Receiver];
    const idx = partyIndexById.get(receiver);
    if (idx === undefined) continue;

    const data = partyLines[idx].data as LineDatum[];
    const previousValue = data.at(-1);
    const previousAmount = previousValue?.[1] ?? 0;
    const previousDate = previousValue?.[2];

    if (previousDate === donation[DonationField.Date] && previousValue) {
      previousValue[1] += donation[DonationField.Amount];
    } else {
      data.push([
        new Date(donation[DonationField.Date]),
        previousAmount + donation[DonationField.Amount],
        donation[DonationField.Date],
      ]);
    }

    partySums[receiver] =
      (partySums[receiver] ?? 0) + donation[DonationField.Amount];
  }

  padPartyLines(partyLines, minX, maxX, isOngoing, now);

  const option = buildTimeseriesEChartsOption({
    input,
    leftmostYear,
    rightmostYear,
    maxX,
    minValueSpan: DAY_MS * 5,
    minInterval: DAY_MS,
    partyLines,
    partySums,
    formatLineItem: (marker, partyShort, formattedSum) =>
      `${marker} ${partyShort}: ${formattedSum}`,
    formatTooltipHeader: (date) =>
      `<div style="font-size:14px;color:#666;font-weight:600;line-height:1;margin-bottom:5px">${formatDonationDate(locale, utcDay(date))}</div>`,
  });

  return { option, filteredYearDonationCount, filteredYearDonationSum };
}

export interface DonationStackedTimeseriesInput extends SharedTimeseriesInput {
  donationsHaveYearsOnly?: boolean;
}

export function buildDonationStackedTimeseriesOption(
  input: DonationStackedTimeseriesInput,
): EChartsOption {
  const {
    donations,
    years,
    parties,
    now,
    limitToFirstDateYear,
    locale,
    donationsHaveYearsOnly = false,
  } = input;

  const leftmostYear = limitToFirstDateYear
    ? donations[0][DonationField.Date].substring(0, 4)
    : years.at(0)!;
  const rightmostYear = years.at(-1)!;
  const isOngoing = parseInt(rightmostYear, 10) >= new Date(now).getFullYear();

  const minX = new Date(leftmostYear).getTime();
  const maxX = new Date(`${parseInt(rightmostYear, 10) + 1}`).getTime();

  const partySumsPerDate: Record<string, Record<string, number>> = {};

  const partyLines: LineSeriesOption[] = parties.map((party, idx) => ({
    ...symbolConfiguration(idx),
    yAxisIndex: 0,
    name: party[PartyField.Id],
    type: "line",
    step: "end",
    stack: "total",
    areaStyle: {},
    emphasis: {
      focus: "series",
    },
    symbolSize: ([timestamp, value, date]: [number, number, string?]) => {
      if (value === 0) return 0;
      if ((isOngoing && timestamp === now) || maxX === timestamp) return 0;
      if (!date || !partySumsPerDate[date]?.[party[PartyField.Id]]) return 0;
      return 10;
    },
    color: party[PartyField.Color] ?? undefined,
    data: [],
  }));

  const yearsSet = new Set<string>(years);
  const partyIndexById = new Map<string, number>(
    parties.map((p, idx) => [p[PartyField.Id], idx]),
  );
  const partySums: Record<string, number> = {};

  for (const donation of donations) {
    if (
      donation[DonationField.Date] === donationYear(donation) &&
      !donationsHaveYearsOnly
    ) {
      continue;
    }
    if (!yearsSet.has(donationYear(donation))) continue;

    const receiver = donation[DonationField.Receiver];
    const idx = partyIndexById.get(receiver);
    if (idx === undefined) continue;

    const dateStr = donation[DonationField.Date];
    partySumsPerDate[dateStr] ??= {};
    partySumsPerDate[dateStr][receiver] =
      (partySumsPerDate[dateStr][receiver] ?? 0) +
      donation[DonationField.Amount];

    const data = partyLines[idx].data as LineDatum[];
    const previousValue = data.at(-1);
    const previousAmount = previousValue?.[1] ?? 0;
    const previousDate = previousValue?.[2];

    if (previousDate === dateStr && previousValue) {
      previousValue[1] += donation[DonationField.Amount];
    } else {
      data.push([
        new Date(dateStr),
        previousAmount + donation[DonationField.Amount],
        dateStr,
      ]);

      // Keep all other party series aligned on the same dates for stacking
      partyLines.forEach((line, lineIdx) => {
        if (lineIdx !== idx) {
          const lineData = line.data as LineDatum[];
          lineData.push([
            new Date(dateStr),
            lineData.at(-1)?.[1] ?? 0,
            dateStr,
          ]);
        }
      });
    }

    partySums[receiver] =
      (partySums[receiver] ?? 0) + donation[DonationField.Amount];
  }

  padPartyLines(partyLines, minX, maxX, isOngoing, now);

  return buildTimeseriesEChartsOption({
    input,
    leftmostYear,
    rightmostYear,
    maxX,
    minValueSpan: donationsHaveYearsOnly ? DAY_MS * 365 : DAY_MS * 5,
    minInterval: donationsHaveYearsOnly ? DAY_MS * 365 : DAY_MS,
    partyLines,
    partySums,
    formatLineItem: (marker, partyShort, formattedSum) =>
      `${marker} <span class="font-medium">${partyShort}</span>: ${formattedSum}`,
    formatTooltipHeader: (date) => {
      const formattedDate = formatDonationDate(
        locale,
        utcDay(date),
        donationsHaveYearsOnly ? "year" : "long",
      );
      return `<div class="text-sm font-semibold mb-2">${formattedDate}</div>`;
    },
  });
}
