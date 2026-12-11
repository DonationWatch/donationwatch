"use client";

import type { Donation } from "@donationwatch/core/types/donation";
import type { Party } from "@donationwatch/core/types/party";

import { donorIdFor } from "@donationwatch/core/utils/entity-id";
import { useLocale } from "next-intl";
import { useRouter } from "next/navigation";

import {
  usePartiesMap,
  useRequiredCountryConfig,
} from "@/components/providers/country-provider";
import { useBrowserBasedLocale } from "@/hooks/use-browser-based-locale";
import { useChart } from "@/hooks/use-chart";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";
import { donorPath } from "@/utils/entity-routes";

import { ExpandableReactEchart } from "./expandable-react-echart";
import { extractTreemapClickTarget } from "./options/shared";
import { buildDonorTypesTreemapOption } from "./options/treemap-options";

export const DonorTypesTreemap = ({
  title,
  subtitle,
  donations,
  parties = [],
  years = [],
  height,
}: {
  title: string;
  subtitle: string;
  donations: Donation[];
  parties?: Party[];
  years?: string[];
  height: number;
}) => {
  const country = useRequiredCountryConfig();
  const t = useTranslations();
  const locale = useLocale();
  const browserBasedLocale = useBrowserBasedLocale();
  const partiesMap = usePartiesMap();
  const router = useRouter();
  const { backgroundColor, isMobile, treemapBorderColor } = useChart();

  if (!donations.length) return null;

  const { option, years: resolvedYears } = buildDonorTypesTreemapOption({
    donations,
    partiesMap,
    country,
    locale: browserBasedLocale,
    backgroundColor,
    treemapBorderColor,
    isMobile,
    seriesName: t("years.title"),
    formatDonorType: (type) => t(`donor_type.${type}`),
    parties,
    years,
  });

  return (
    <ExpandableReactEchart
      height={height}
      title={title}
      subtitle={subtitle}
      years={resolvedYears}
      feature="treemap"
      option={option}
      onClick={(params) => {
        const target = extractTreemapClickTarget(params);
        if (target?.depth === 4) {
          const donorId = donorIdFor(country, target.id);
          router.push(donorPath(locale, country.id, donorId));
        }
      }}
    />
  );
};
