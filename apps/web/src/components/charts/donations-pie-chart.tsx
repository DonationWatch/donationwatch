"use client";
import type { PartyYearStatsByYear } from "@donationwatch/data/loader/party-year-stats";
import type { PartySum } from "@donationwatch/data/queries/years-overview-stats";
import type { TreemapSeriesNodeItemOption } from "echarts/types/src/chart/treemap/TreemapSeries.js";

import { PartyField } from "@donationwatch/core/types/party";
import { PartyStatField } from "@donationwatch/core/types/party-stats";
import { getCountryName } from "@donationwatch/core/utils/countries";
import { formatYearsRange } from "@donationwatch/core/utils/formatter";
import { useLocale } from "next-intl";
import { useRouter } from "next/navigation";

import {
  findParty,
  usePartiesMap,
  useRequiredCountryConfig,
} from "@/components/providers/country-provider";
import { useBrowserBasedLocale } from "@/hooks/use-browser-based-locale";
import { useChart } from "@/hooks/use-chart";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";
import { partyPath } from "@/utils/entity-routes";

import { ExpandableReactEchart } from "./expandable-react-echart";
import { buildPartySharesTreemapOption } from "./options/treemap-options";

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

  const option = buildPartySharesTreemapOption({
    partySums,
    partiesMap,
    country,
    locale: browserBasedLocale,
    backgroundColor,
    isMobile,
  });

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

        const nodeId = (params.data as TreemapSeriesNodeItemOption)?.["id"];
        const party =
          nodeId === undefined ? undefined : findParty(partiesMap, `${nodeId}`);
        if (!party) return;

        router.push(partyPath(locale, country.id, party[PartyField.Id]));
      }}
    />
  );
};
