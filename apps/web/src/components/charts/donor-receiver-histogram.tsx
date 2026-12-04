"use client";

import type { Donation } from "@donationwatch/core/types/donation";
import type { Party } from "@donationwatch/core/types/party";

import { usePartiesMap } from "@/components/providers/country-provider";
import { useBrowserBasedLocale } from "@/hooks/use-browser-based-locale";
import { useChart } from "@/hooks/use-chart";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";

import { ExpandableReactEchart } from "./expandable-react-echart";
import { buildDonorReceiverHistogramOption } from "./options/bar-options";

export const DonorReceiverHistogram = ({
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
  const { backgroundColor, isDark } = useChart();

  if (!donations.length) return null;

  const { option, years: resolvedYears } = buildDonorReceiverHistogramOption({
    donations,
    partiesMap,
    locale: browserBasedLocale,
    backgroundColor,
    isDark,
    seriesName: t("years.title"),
    formatTooltip: (donors, partyCount) =>
      t("donors.histogram.tooltip", { donors, parties: partyCount }),
    parties,
    years,
  });

  return (
    <ExpandableReactEchart
      height={400}
      title={title}
      subtitle={subtitle}
      years={resolvedYears}
      feature="bar"
      option={option}
    />
  );
};
