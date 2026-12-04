"use client";
import type { Donation } from "@donationwatch/core/types/donation";
import type { Party } from "@donationwatch/core/types/party";
import type { EChartsOption } from "echarts";
import type { CallbackDataParams } from "echarts/types/dist/shared";

import { DonationField } from "@donationwatch/core/types/donation";
import { PartyField } from "@donationwatch/core/types/party";
import { donationYear } from "@donationwatch/core/utils/date";
import { formatNumber } from "@donationwatch/core/utils/formatter";

import { usePartiesMap } from "@/components/providers/country-provider";
import { useBrowserBasedLocale } from "@/hooks/use-browser-based-locale";
import { useChart } from "@/hooks/use-chart";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";

import { ExpandableReactEchart } from "./expandable-react-echart";

// Bar chart that represents a histogram of x axis being the amount of distinct receivers per donor
export const LoadedDonorReceiverHistogram = ({
  title,
  subtitle,
  donations,
  parties = [],
  years = [],
}: {
  title: string;
  subtitle: string;
  donations: Donation[];
  parties?: Party[];
  years?: string[];
}) => {
  const t = useTranslations();
  const browserBasedLocale = useBrowserBasedLocale();
  const partiesMap = usePartiesMap();

  const yearsSet = new Set<string>(years);
  const partiesSet = new Set<Party>(parties);

  const donorReceivers: Record<string, Set<string>> = {};

  donations.forEach((donation) => {
    if (!years.length) {
      yearsSet.add(donationYear(donation));
    }
    if (!parties.length) {
      partiesSet.add(partiesMap[donation[DonationField.Receiver]]);
    }
  });

  years = years.length ? years : Array.from(yearsSet);
  parties = parties.length ? parties : Array.from(partiesSet);

  const { backgroundColor, isDark } = useChart();

  if (!donations.length) return null;

  const partyIdsSet = new Set<string>(parties.map((p) => p[PartyField.Id]));

  donations.forEach((donation) => {
    if (!yearsSet.has(donationYear(donation))) return;
    if (!partyIdsSet.has(donation[DonationField.Receiver])) return;

    donorReceivers[donation[DonationField.DonorName]] ??= new Set();
    donorReceivers[donation[DonationField.DonorName]].add(
      donation[DonationField.Receiver],
    );
  });

  // count each bucket
  const bucketCounts: Record<number, number> = {};
  Object.values(donorReceivers).forEach((receiversSet) => {
    const receiversCount = receiversSet.size;
    bucketCounts[receiversCount] ??= 0;
    bucketCounts[receiversCount] += 1;
  });

  // Fill holes in the receiver counts so we have contiguous buckets
  const bucketKeys = Object.keys(bucketCounts).map(Number);
  if (bucketKeys.length) {
    const minCount = Math.min(...bucketKeys);
    const maxCount = Math.max(...bucketKeys);
    for (let i = minCount; i <= maxCount; i++) {
      bucketCounts[i] ??= 0;
    }
  }

  // prepare data for echart
  const sortedBuckets = Object.entries(bucketCounts)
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

        return t("donors.histogram.tooltip", {
          donors: formatNumber(browserBasedLocale, donorCount),
          parties: formatNumber(browserBasedLocale, receiversCount),
        });
      },
    },
    xAxis: {
      position: "left",
      type: "category",
    },
    yAxis: [
      {
        position: "left",
        // type: "log",
        // logBase: 4,
        axisLabel: {
          formatter: (value: number) => formatNumber(browserBasedLocale, value),
        },
        minorSplitLine: {
          show: true,
          lineStyle: {
            color: isDark ? "#94a3b8" : "#1e293b",
            width: 0.5,
            type: "dotted",
          },
        },
        // Manually add minor grid lines by specifying split lines at desired positions
        splitLine: {
          show: true,
          lineStyle: {
            color: isDark ? "#64748b" : "#94a3b8",
            width: 1,
          },
          interval: function (value) {
            // Show split line for every log interval (e.g., 1, 2, 3, ..., 10, 20, ..., 100, etc.)
            return Math.log10(value) % 1 !== 0; // This is a simplified example
          },
        },
      },
    ],
    series: [
      {
        type: "bar",
        data: sortedBuckets.map(({ receiversCount, donorCount }) => [
          receiversCount,
          donorCount,
        ]),
        name: t("years.title"),
      },
    ],
  };
  return (
    <ExpandableReactEchart
      height={400}
      title={title}
      subtitle={subtitle}
      years={years}
      feature="bar"
      option={option}
    />
  );
};

export const DonorReceiverHistogram = ({
  years,
  parties,
  title,
  subtitle,
  donations,
}: {
  years: string[];
  parties: Party[];
  tooSmallAreaColor?: string;
  title: string;
  subtitle: string;
  donations: Donation[];
}) => {
  return (
    <LoadedDonorReceiverHistogram
      title={title}
      subtitle={subtitle}
      donations={donations}
      parties={parties}
      years={years}
    />
  );
};
