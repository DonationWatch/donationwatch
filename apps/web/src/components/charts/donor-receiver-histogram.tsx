"use client";

import type { Donation } from "@donationwatch/core/types/donation";
import type { Party } from "@donationwatch/core/types/party";

import { formatNumber } from "@donationwatch/core/utils/formatter";

import { usePartiesMap } from "@/components/providers/country-provider";
import { useBrowserBasedLocale } from "@/hooks/use-browser-based-locale";
import { useChart } from "@/hooks/use-chart";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";

import {
  ExpandableReactEchart,
  LoadingChartCard,
} from "./expandable-react-echart";
import { buildDonorReceiverHistogramOption } from "./options/bar-options";

const DONOR_RECEIVER_HISTOGRAM_HEIGHT = 400;

export const DonorReceiverHistogramLoading = ({
  title,
  subtitle,
  years,
}: {
  title: string;
  subtitle: string;
  years?: string[];
}) => (
  <LoadingChartCard
    height={DONOR_RECEIVER_HISTOGRAM_HEIGHT}
    feature="bar"
    title={title}
    subtitle={subtitle}
    years={years}
  />
);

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
    formatTooltip: (donorCount, partyCount) =>
      t("donors.histogram.tooltip", {
        donors: donorCount,
        formattedDonors: formatNumber(browserBasedLocale, donorCount),
        parties: partyCount,
        formattedParties: formatNumber(browserBasedLocale, partyCount),
      }),
    parties,
    years,
  });

  return (
    <ExpandableReactEchart
      height={DONOR_RECEIVER_HISTOGRAM_HEIGHT}
      title={title}
      subtitle={subtitle}
      years={resolvedYears}
      feature="bar"
      option={option}
    />
  );
};
