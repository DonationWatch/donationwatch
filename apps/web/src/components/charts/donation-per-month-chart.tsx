"use client";
import type { Donation } from "@donationwatch/core/types/donation";
import type { Party } from "@donationwatch/core/types/party";

import {
  usePartiesMap,
  useRequiredCountryConfig,
} from "@/components/providers/country-provider";
import { useBrowserBasedLocale } from "@/hooks/use-browser-based-locale";
import { useChart } from "@/hooks/use-chart";

import { ExpandableReactEchart } from "./expandable-react-echart";
import {
  type DonationPerMonthResolution,
  buildDonationPerMonthBarOption,
} from "./options/bar-options";

export type { DonationPerMonthResolution };

export const DonationPerMonthChart = ({
  title: chartTitle,
  subtitle,
  years,
  parties,
  limitToFirstDateYear,
  donations,
  resolution = "month",
}: {
  donations: Donation[];
  years: string[];
  parties: Party[];
  title: string;
  subtitle: string;
  limitToFirstDateYear?: boolean;
  resolution?: DonationPerMonthResolution;
}) => {
  const country = useRequiredCountryConfig();
  const browserBasedLocale = useBrowserBasedLocale();
  const { backgroundColor, isMobile, isDark } = useChart();
  const partiesMap = usePartiesMap();

  const option = buildDonationPerMonthBarOption({
    donations,
    years,
    parties,
    partiesMap,
    country,
    locale: browserBasedLocale,
    backgroundColor,
    isMobile,
    isDark,
    limitToFirstDateYear,
    resolution,
  });

  return (
    <ExpandableReactEchart
      height={350}
      feature="bar"
      option={option}
      title={chartTitle}
      subtitle={subtitle}
      years={years}
    />
  );
};
