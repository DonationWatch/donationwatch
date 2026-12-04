"use client";
import type { ReceiverId } from "@donationwatch/core/types/donation";
import type { PartyYearStatsByYear } from "@donationwatch/data/loader/party-year-stats";
import type { PartySum } from "@donationwatch/data/queries/get-parties-sum";
import type { EChartsOption, TreemapSeriesOption } from "echarts";
import type { TreemapSeriesNodeItemOption } from "echarts/types/src/chart/treemap/TreemapSeries.js";

import { PartyField } from "@donationwatch/core/types/party";
import { PartyStatField } from "@donationwatch/core/types/party-stats";
import { getCountryName } from "@donationwatch/core/utils/countries";
import {
  formatCountryCurrency,
  formatYearsRange,
} from "@donationwatch/core/utils/formatter";
import { useLocale } from "next-intl";
import { useRouter } from "next/navigation";

import {
  usePartiesMap,
  useRequiredCountryConfig,
} from "@/components/providers/country-provider";
import { useBrowserBasedLocale } from "@/hooks/use-browser-based-locale";
import { useChart } from "@/hooks/use-chart";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";

import { ExpandableReactEchart } from "./expandable-react-echart";

export const DonationsPieChart = ({
  partyYearsSums,
  years,
  sums,
}: {
  partyYearsSums?: PartyYearStatsByYear;
  years: string[];
  sums?: PartySum[];
}) => {
  const country = useRequiredCountryConfig();
  const t = useTranslations();
  const tCountries = useTranslations("countries");
  const locale = useLocale();
  const browserBasedLocale = useBrowserBasedLocale();
  const router = useRouter();
  const { backgroundColor, isMobile } = useChart();
  const partiesMap = usePartiesMap();
  const partySums: Record<string, number> = {};

  if (sums) {
    sums.forEach(([partyId, data]) => {
      partySums[partyId] = data.sum;
    });
  } else if (partyYearsSums) {
    Object.entries(partyYearsSums).forEach(([year, yearSums]) => {
      if (!years.includes(year)) return;

      Object.entries(yearSums).forEach(([party, partySum]) => {
        partySums[party] ??= 0;
        partySums[party] += partySum[PartyStatField.Sum];
      });
    });
  }

  const treemapData: TreemapSeriesNodeItemOption[] = Object.entries(
    partySums,
  ).map(([partyId, sum]) => {
    const party = partiesMap[partyId as ReceiverId];
    return {
      id: party[PartyField.Id],
      name: party[PartyField.Short],
      value: sum,
      colorSaturation: [0.35, 0.5],
      itemStyle: {
        color: party[PartyField.Color],
        borderRadius: 4,
      },
      label: {
        position: "insideTopLeft",
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        formatter(params: any) {
          if (params.treeAncestors.length === 1) return "aaa";

          if (params.treeAncestors.length === 2) {
            // is "root" level
            return `{name|${params.name}}\n{value|${formatCountryCurrency(browserBasedLocale, params.value as number, country)}}`;
          }

          return ``;
        },
        rich: {
          name: {
            fontWeight: "bold",
            padding: [0, 0, 4, 0],
            textBorderColor: `color-mix(in srgb, ${party[PartyField.Color]} 40%, black)`,
            textBorderWidth: 3,
            textShadowBlur: 0,
          },
          value: {
            fontWeight: "bold",
            textBorderColor: `color-mix(in srgb, ${party[PartyField.Color]} 40%, black)`,
            textBorderWidth: 3,
            textShadowBlur: 0,
          },
        },
      },
    };
  });

  const option: EChartsOption = {
    grid: {
      top: "20px",
      bottom: "60px",
    },
    backgroundColor,
    tooltip: {
      confine: true,
      trigger: "item",
      valueFormatter: (value) =>
        formatCountryCurrency(browserBasedLocale, value as number, country),
    },
    series: [
      {
        type: "treemap",
        roam: !isMobile,
        nodeClick: false,
        visibleMin: 300,
        left: 20,
        right: 20,
        top: 20,
        bottom: 20,
        upperLabel: {
          show: false,
        },
        label: {
          position: "insideTopLeft",
          formatter: (params) => {
            return `{amount|${formatCountryCurrency(browserBasedLocale, params.value as number, country)}}`;
          },
          rich: {
            amount: {
              fontWeight: "bold",
              textBorderColor: "rgba(0,0,0,.5)",
              textBorderWidth: 3,
            },
          },
        },
        breadcrumb: {
          show: false,
        },
        itemStyle: {
          gapWidth: 5,
          borderColor: "transparent",
        },
        data: treemapData,
      } satisfies TreemapSeriesOption,
    ],
  };

  return (
    <ExpandableReactEchart
      height={650}
      title={t("overview.pie.title")}
      subtitle={t("overview.pie.subtitle", {
        country: getCountryName(country, tCountries),
        years: formatYearsRange(years),
      })}
      years={years}
      feature="treemap"
      option={option}
      onClick={(params) => {
        if (params.componentType !== "series") return;
        if (params.componentSubType !== "treemap") return;

        const party = (params.data as TreemapSeriesNodeItemOption)?.["id"];
        if (!party) return;

        router.push(`/${locale}/${country.id}/party/${party}`);
      }}
    />
  );
};
