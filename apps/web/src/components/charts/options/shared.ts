import type { CountryConfig } from "@donationwatch/core/types/country-config";
import type { Donation, ReceiverId } from "@donationwatch/core/types/donation";
import type { Party } from "@donationwatch/core/types/party";
import type { BrowserBasedLocale } from "@donationwatch/core/utils/locales";
import type {
  LineSeriesOption,
  XAXisComponentOption,
  YAXisComponentOption,
} from "echarts";

import { DonationField } from "@donationwatch/core/types/donation";
import { PartyField } from "@donationwatch/core/types/party";
import { donationYear } from "@donationwatch/core/utils/date";
import { buildElectionTimelineMarkArea } from "@donationwatch/core/utils/election-marker";
import {
  formatCompactCountryCurrency,
  formatTwoDigitDate,
} from "@donationwatch/core/utils/formatter";

export const DAY_MS = 1000 * 60 * 60 * 24;

export interface DonationChartBaseInput {
  donations: Donation[];
  partiesMap: Record<ReceiverId, Party>;
  country: CountryConfig;
  locale: BrowserBasedLocale;
  backgroundColor: string;
  isMobile: boolean;
  parties?: Party[];
  years?: string[];
}

export interface DonationScope {
  years: string[];
  yearsSet: Set<string>;
  parties: Party[];
  partyIdsSet: Set<string>;
}

export function resolveDonationScope(
  donations: Donation[],
  partiesMap: Record<ReceiverId, Party>,
  years: string[] = [],
  parties: Party[] = [],
): DonationScope {
  const yearsSet = new Set<string>(years);
  const partiesSet = new Set<Party>(parties);

  for (const donation of donations) {
    if (!years.length) {
      yearsSet.add(donationYear(donation));
    }
    if (!parties.length) {
      const party = partiesMap[donation[DonationField.Receiver]];
      if (party) {
        partiesSet.add(party);
      }
    }
  }

  const resolvedYears = years.length ? years : Array.from(yearsSet);
  const resolvedParties = parties.length ? parties : Array.from(partiesSet);

  return {
    years: resolvedYears,
    yearsSet,
    parties: resolvedParties,
    partyIdsSet: new Set<string>(resolvedParties.map((p) => p[PartyField.Id])),
  };
}

export function filterScopedDonations(
  donations: Donation[],
  scope: DonationScope,
): Donation[] {
  return donations.filter(
    (donation) =>
      scope.yearsSet.has(donationYear(donation)) &&
      scope.partyIdsSet.has(donation[DonationField.Receiver]),
  );
}

export function buildSharedAxisPointer(
  locale: BrowserBasedLocale,
  country: CountryConfig,
  formatX: (date: Date) => string,
) {
  return {
    type: "cross" as const,
    label: {
      backgroundColor: "#6a7985",
      formatter: (params: { axisDimension?: string; value: unknown }) => {
        if (params.axisDimension === "y") {
          return formatCompactCountryCurrency(
            locale,
            params.value as number,
            country,
          );
        }
        if (params.axisDimension === "x") {
          return formatX(new Date(params.value as number));
        }
        return "";
      },
    },
  };
}

export function buildSharedDataZoom(
  locale: BrowserBasedLocale,
  minValueSpan: number,
  labelFormatter?: (value: number) => string,
) {
  return [
    {
      type: "inside" as const,
      filterMode: "none" as const,
      minValueSpan,
    },
    {
      id: "dataZoomX",
      type: "slider" as const,
      xAxisIndex: [0],
      filterMode: "none" as const,
      labelFormatter:
        labelFormatter ??
        ((value: number) => formatTwoDigitDate(locale, value)),
      bottom: 20,
      minValueSpan,
    },
  ];
}

export function buildTimeXAxis(
  leftmostYear: string,
  rightmostYear: string,
  minInterval: number,
): XAXisComponentOption {
  return {
    type: "time",
    min: new Date(`${parseInt(leftmostYear, 10) - 1}-12-31`),
    max: new Date(`${parseInt(rightmostYear, 10) + 1}-01-01`),
    minInterval,
  };
}

export function buildCurrencyYAxis(
  locale: BrowserBasedLocale,
  country: CountryConfig,
): YAXisComponentOption[] {
  return [
    {
      position: "left",
      type: "value",
      axisLabel: {
        formatter: (value: number) =>
          formatCompactCountryCurrency(locale, value, country),
      },
    },
  ];
}

export function buildElectionMarkLineSeries(
  country: CountryConfig,
  years: string[],
  isMobile: boolean,
  isDark: boolean,
): LineSeriesOption {
  return {
    yAxisIndex: 0,
    type: "line",
    data: [],
    markLine: buildElectionTimelineMarkArea(country, years, isMobile, isDark),
  };
}

export function buildStandardCartesianGrid(isMobile: boolean) {
  return {
    right: isMobile ? 10 : 20,
    left: isMobile ? 10 : 20,
    top: isMobile ? 50 : 80,
    bottom: isMobile ? 35 : 60,
    containLabel: true,
  };
}

export function buildHorizontalLegend(data: string[], isMobile: boolean) {
  return {
    show: !isMobile,
    top: 20,
    padding: [0, 20],
    orient: "horizontal" as const,
    data,
  };
}

export function extractTreemapClickTarget(params: {
  componentType?: string;
  componentSubType?: string;
}): { id: string; depth: number } | null {
  if (params.componentType !== "series") return null;
  if (params.componentSubType !== "treemap") return null;

  const typed = params as unknown as {
    data?: { id?: string };
    treeAncestors?: unknown[];
  };
  const id = typed.data?.id;
  if (!id) return null;

  return { id, depth: typed.treeAncestors?.length ?? 0 };
}
