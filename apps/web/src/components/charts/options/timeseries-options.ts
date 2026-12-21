import type { ReceiverId } from "@donationwatch/core/types/donation";
import type { Party } from "@donationwatch/core/types/party";
import type { EChartsOption, LineSeriesOption } from "echarts";

import { DonationField } from "@donationwatch/core/types/donation";
import { PartyField } from "@donationwatch/core/types/party";
import {
  DAY_MS,
  currentYear,
  donationYear,
  isYearOnlyDate,
  toIsoDate,
} from "@donationwatch/core/utils/date";
import {
  formatCountryCurrency,
  formatDonationDate,
} from "@donationwatch/core/utils/formatter";

import {
  type DonationChartBaseInput,
  buildCurrencyYAxis,
  buildElectionMarkLineSeries,
  buildSharedAxisPointer,
  buildSharedDataZoom,
  buildTimeXAxis,
} from "./shared";

// Every x position here is a UTC-midnight timestamp (`new Date("2024-05-09")`,
// `new Date("2024")`), so dates are read back with `toIsoDate` (UTC calendar day).
type LineDatum = [number | Date, number, string?];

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
  /** Tooltip header for a step of donations that have only a year ("2024"). */
  formatYearOnly?: (year: string) => string;
}

/**
 * X position of a donation date. A year-only date ("2024") has no day, so it
 * goes on 31 December: the cumulative line is then right at each year end. In
 * the current year it goes on today at the latest.
 */
export function donationDatePosition(date: string, now: number): number {
  if (!isYearOnlyDate(date)) return new Date(date).getTime();
  return Math.min(
    new Date(`${date}-12-31`).getTime(),
    Math.floor(now / DAY_MS) * DAY_MS,
  );
}

const yearOnlyLabel = (input: SharedTimeseriesInput, year: string) =>
  input.formatYearOnly?.(year) ?? year;

/** Donations of `years` in chart order, each with its x position. */
function positionedDonations(input: SharedTimeseriesInput) {
  const yearsSet = new Set<string>(input.years);
  return input.donations
    .filter((donation) => yearsSet.has(donationYear(donation)))
    .map((donation) => ({
      donation,
      x: donationDatePosition(donation[DonationField.Date], input.now),
    }))
    .toSorted(
      (a, b) =>
        a.x - b.x ||
        Number(isYearOnlyDate(a.donation[DonationField.Date])) -
          Number(isYearOnlyDate(b.donation[DonationField.Date])),
    );
}

export interface TimeseriesOptionResult {
  option: EChartsOption;
  yearOnlyDonationCount: number;
  yearOnlyDonationSum: number;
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
  minValueSpan: number;
  minInterval: number;
  partyLines: LineSeriesOption[];
  partySums: Record<string, number>;
  formatLineItem: (
    marker: string,
    partyShort: string,
    formattedSum: string,
  ) => string;
  formatTooltipHeader: (date: number | Date, dateStr?: string) => string;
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
      formatDonationDate(locale, toIsoDate(value), "twoDigit"),
    ),
    tooltip: {
      confine: true,
      trigger: "axis",
      axisPointer: buildSharedAxisPointer(locale, country, (date) =>
        formatDonationDate(locale, toIsoDate(date), "monthYear"),
      ),
      formatter: (params) => {
        if (!Array.isArray(params)) return "";

        const lines: string[] = [];

        for (const param of params) {
          const [, sum, dateStr] = param.value as LineDatum;
          if (!dateStr) continue;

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

        const [date, , dateStr] = params[0].data as LineDatum;
        return `${formatTooltipHeader(date, dateStr)}${lines.join("<br/>")}`;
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
): TimeseriesOptionResult {
  const { donations, years, parties, now, limitToFirstDateYear, locale } =
    input;

  const leftmostYear = limitToFirstDateYear
    ? donationYear(donations[0])
    : years.at(0)!;
  const rightmostYear = years.at(-1)!;
  const isOngoing = rightmostYear >= currentYear(now);

  const minX = new Date(leftmostYear).getTime();
  const maxX = new Date(`${parseInt(rightmostYear, 10) + 1}`).getTime();

  const partyLines: LineSeriesOption[] = parties.map((party, idx) => ({
    ...symbolConfiguration(idx),
    yAxisIndex: 0,
    name: party[PartyField.Id],
    type: "line",
    step: "end",
    symbolSize: ([, value, dateStr]: LineDatum) => {
      if (value === 0 || !dateStr) return 0;
      return 10;
    },
    color: party[PartyField.Color] ?? undefined,
    data: [],
  }));

  const partyIndexById = new Map<string, number>(
    parties.map((p, idx) => [p[PartyField.Id], idx]),
  );
  const partySums: Record<string, number> = {};
  let yearOnlyDonationSum = 0;
  let yearOnlyDonationCount = 0;

  for (const { donation, x } of positionedDonations(input)) {
    const receiver = donation[DonationField.Receiver];
    const idx = partyIndexById.get(receiver);
    if (idx === undefined) continue;

    const dateStr = donation[DonationField.Date];
    if (isYearOnlyDate(dateStr)) {
      yearOnlyDonationCount++;
      yearOnlyDonationSum += donation[DonationField.Amount];
    }

    const data = partyLines[idx].data as LineDatum[];
    const previousValue = data.at(-1);
    const previousAmount = previousValue?.[1] ?? 0;

    if (previousValue && previousValue[0] === x) {
      previousValue[1] += donation[DonationField.Amount];
    } else {
      data.push([x, previousAmount + donation[DonationField.Amount], dateStr]);
    }

    partySums[receiver] =
      (partySums[receiver] ?? 0) + donation[DonationField.Amount];
  }

  padPartyLines(partyLines, minX, maxX, isOngoing, now);

  const option = buildTimeseriesEChartsOption({
    input,
    leftmostYear,
    rightmostYear,
    minValueSpan: DAY_MS * 5,
    minInterval: DAY_MS,
    partyLines,
    partySums,
    formatLineItem: (marker, partyShort, formattedSum) =>
      `${marker} ${partyShort}: ${formattedSum}`,
    formatTooltipHeader: (date, dateStr) =>
      `<div style="font-size:14px;color:#666;font-weight:600;line-height:1;margin-bottom:5px">${
        dateStr && isYearOnlyDate(dateStr)
          ? yearOnlyLabel(input, dateStr)
          : formatDonationDate(locale, toIsoDate(date))
      }</div>`,
  });

  return { option, yearOnlyDonationCount, yearOnlyDonationSum };
}

export interface DonationStackedTimeseriesInput extends SharedTimeseriesInput {
  donationsHaveYearsOnly?: boolean;
}

export function buildDonationStackedTimeseriesOption(
  input: DonationStackedTimeseriesInput,
): TimeseriesOptionResult {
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
    ? donationYear(donations[0])
    : years.at(0)!;
  const rightmostYear = years.at(-1)!;
  const isOngoing = rightmostYear >= currentYear(now);

  const minX = new Date(leftmostYear).getTime();
  const maxX = new Date(`${parseInt(rightmostYear, 10) + 1}`).getTime();

  const partySumsPerX = new Map<number, Record<string, number>>();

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
    symbolSize: ([timestamp, value, dateStr]: LineDatum) => {
      if (value === 0 || !dateStr) return 0;
      const x = timestamp instanceof Date ? timestamp.getTime() : timestamp;
      if (!partySumsPerX.get(x)?.[party[PartyField.Id]]) return 0;
      return 10;
    },
    color: party[PartyField.Color] ?? undefined,
    data: [],
  }));

  const partyIndexById = new Map<string, number>(
    parties.map((p, idx) => [p[PartyField.Id], idx]),
  );
  const partySums: Record<string, number> = {};
  let yearOnlyDonationSum = 0;
  let yearOnlyDonationCount = 0;

  for (const { donation, x } of positionedDonations(input)) {
    const receiver = donation[DonationField.Receiver];
    const idx = partyIndexById.get(receiver);
    if (idx === undefined) continue;

    const dateStr = donation[DonationField.Date];
    if (isYearOnlyDate(dateStr)) {
      yearOnlyDonationCount++;
      yearOnlyDonationSum += donation[DonationField.Amount];
    }

    let sumsAtX = partySumsPerX.get(x);
    if (!sumsAtX) {
      sumsAtX = {};
      partySumsPerX.set(x, sumsAtX);
    }
    sumsAtX[receiver] =
      (sumsAtX[receiver] ?? 0) + donation[DonationField.Amount];

    const data = partyLines[idx].data as LineDatum[];
    const previousValue = data.at(-1);
    const previousAmount = previousValue?.[1] ?? 0;

    if (previousValue && previousValue[0] === x) {
      previousValue[1] += donation[DonationField.Amount];
    } else {
      data.push([x, previousAmount + donation[DonationField.Amount], dateStr]);

      // Keep all other party series aligned on the same dates for stacking
      partyLines.forEach((line, lineIdx) => {
        if (lineIdx !== idx) {
          const lineData = line.data as LineDatum[];
          lineData.push([x, lineData.at(-1)?.[1] ?? 0, dateStr]);
        }
      });
    }

    partySums[receiver] =
      (partySums[receiver] ?? 0) + donation[DonationField.Amount];
  }

  padPartyLines(partyLines, minX, maxX, isOngoing, now);

  const option = buildTimeseriesEChartsOption({
    input,
    leftmostYear,
    rightmostYear,
    minValueSpan: donationsHaveYearsOnly ? DAY_MS * 365 : DAY_MS * 5,
    minInterval: donationsHaveYearsOnly ? DAY_MS * 365 : DAY_MS,
    partyLines,
    partySums,
    formatLineItem: (marker, partyShort, formattedSum) =>
      `${marker} <span class="font-medium">${partyShort}</span>: ${formattedSum}`,
    formatTooltipHeader: (date, dateStr) => {
      // When every donation has only a year, the year alone is clear enough.
      const formattedDate =
        dateStr && isYearOnlyDate(dateStr) && !donationsHaveYearsOnly
          ? yearOnlyLabel(input, dateStr)
          : formatDonationDate(
              locale,
              toIsoDate(date),
              donationsHaveYearsOnly ? "year" : "long",
            );
      return `<div class="text-sm font-semibold mb-2">${formattedDate}</div>`;
    },
  });

  return { option, yearOnlyDonationCount, yearOnlyDonationSum };
}
