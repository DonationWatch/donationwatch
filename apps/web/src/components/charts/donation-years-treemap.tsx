"use client";

import type { Donation } from "@donationwatch/core/types/donation";
import type { Party } from "@donationwatch/core/types/party";

import { getDonorName } from "@donationwatch/core/utils/donor";
import { clientSha1 } from "@donationwatch/core/utils/hash";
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
import { extractTreemapClickTarget } from "./options/shared";
import { buildDonationYearsTreemapOption } from "./options/treemap-options";

export const DonationYearsTreemap = ({
  tooSmallAreaColor = "#6366f1",
  title,
  subtitle,
  donations,
  parties = [],
  years = [],
}: {
  tooSmallAreaColor?: string;
  title: string;
  subtitle: string;
  donations: Donation[];
  parties?: Party[];
  years?: string[];
}) => {
  const country = useRequiredCountryConfig();
  const t = useTranslations();
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const browserBasedLocale = useBrowserBasedLocale();
  const partiesMap = usePartiesMap();
  const router = useRouter();
  const { backgroundColor, isMobile, treemapBorderColor } = useChart();

  if (!donations.length) return null;

  const {
    option,
    years: resolvedYears,
    hasPartyLabel,
  } = buildDonationYearsTreemapOption({
    donations,
    partiesMap,
    country,
    locale: browserBasedLocale,
    backgroundColor,
    treemapBorderColor,
    isMobile,
    seriesName: t("years.title"),
    formatDonorName: (rawName) => getDonorName(rawName, tCommon),
    tooSmallAreaColor,
    parties,
    years,
  });

  return (
    <ExpandableReactEchart
      height={600}
      title={title}
      subtitle={subtitle}
      years={resolvedYears}
      feature="treemap"
      option={option}
      onClick={(params) => {
        const target = extractTreemapClickTarget(params);
        if (!target) return;

        if (target.depth === 2) {
          void clientSha1(target.id).then((donorId) => {
            router.push(`/${locale}/${country.id}/donor/${donorId}`);
          });
        }

        if (hasPartyLabel && target.depth === 3) {
          router.push(`/${locale}/${country.id}/party/${target.id}`);
        }
      }}
    />
  );
};
