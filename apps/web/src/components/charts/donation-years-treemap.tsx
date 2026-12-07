"use client";
import type { Donation } from "@donationwatch/core/types/donation";
import type { Party } from "@donationwatch/core/types/party";

import { PartyField } from "@donationwatch/core/types/party";
import { getDonorName } from "@donationwatch/core/utils/donor";
import { donorIdFor } from "@donationwatch/core/utils/entity-id";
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
import { donorPath, partyPath } from "@/utils/entity-routes";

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
          const donorId = donorIdFor(country, target.id);
          router.push(donorPath(locale, country.id, donorId));
        }

        const party =
          hasPartyLabel && target.depth === 3
            ? findParty(partiesMap, target.id)
            : undefined;
        if (party) {
          router.push(partyPath(locale, country.id, party[PartyField.Id]));
        }
      }}
    />
  );
};
