"use client";
import type { Donation } from "@donationwatch/core/types/donation";
import type { Party } from "@donationwatch/core/types/party";

import {
  formatCompactCountryCurrency,
  formatNumber,
} from "@donationwatch/core/utils/formatter";
import { useState } from "react";

import {
  usePartiesMap,
  useRequiredCountryConfig,
} from "@/components/providers/country-provider";
import { useBrowserBasedLocale } from "@/hooks/use-browser-based-locale";
import { useChart } from "@/hooks/use-chart";
import { useClientTranslations } from "@/hooks/use-client-translations";

import {
  ExpandableReactEchart,
  LoadingChartCard,
} from "./expandable-react-echart";
import {
  buildDonationStackedTimeseriesOption,
  buildDonationSumTimeseriesOption,
} from "./options/timeseries-options";

const DONATION_SUM_CHART_HEIGHT = 550;

export const DonationSumChartLoading = ({
  title,
  subtitle,
  years,
}: {
  title: string;
  subtitle: string;
  years?: string[];
}) => (
  <LoadingChartCard
    height={DONATION_SUM_CHART_HEIGHT}
    feature="line"
    title={title}
    subtitle={subtitle}
    years={years}
  />
);

export const DonationSumChart = ({
  title: chartTitle,
  subtitle,
  years,
  parties,
  limitToFirstDateYear,
  donations,
}: {
  donations: Donation[];
  years: string[];
  parties: Party[];
  title: string;
  subtitle: string;
  limitToFirstDateYear?: boolean;
}) => {
  const country = useRequiredCountryConfig();
  const browserBasedLocale = useBrowserBasedLocale();
  const { backgroundColor, isMobile, isDark } = useChart();
  const tYears = useClientTranslations("years");
  const partiesMap = usePartiesMap();
  const [now] = useState(() => Date.now());

  if (!donations.length) return null;

  const { option, filteredYearDonationCount, filteredYearDonationSum } =
    buildDonationSumTimeseriesOption({
      donations,
      years,
      parties,
      partiesMap,
      country,
      locale: browserBasedLocale,
      backgroundColor,
      isMobile,
      isDark,
      now,
      limitToFirstDateYear,
    });

  const filteredEntriesSubtitle =
    filteredYearDonationCount > 0
      ? tYears("no_date_omitted", {
          sum: formatCompactCountryCurrency(
            browserBasedLocale,
            filteredYearDonationSum,
            country,
          ),
          count: filteredYearDonationCount,
          formattedCount: formatNumber(
            browserBasedLocale,
            filteredYearDonationCount,
          ),
        })
      : undefined;

  const fullSubtitle = filteredEntriesSubtitle
    ? `${subtitle} ${filteredEntriesSubtitle}`
    : subtitle;

  return (
    <ExpandableReactEchart
      height={DONATION_SUM_CHART_HEIGHT}
      feature="line"
      option={option}
      title={chartTitle}
      subtitle={fullSubtitle}
      years={years}
    />
  );
};

export const DonationStackedTimeseriesChart = ({
  title: chartTitle,
  subtitle,
  years,
  parties,
  limitToFirstDateYear,
  donations,
  donationsHaveYearsOnly = false,
}: {
  donations: Donation[];
  years: string[];
  parties: Party[];
  title: string;
  subtitle: string;
  limitToFirstDateYear?: boolean;
  donationsHaveYearsOnly?: boolean;
}) => {
  const country = useRequiredCountryConfig();
  const browserBasedLocale = useBrowserBasedLocale();
  const { backgroundColor, isMobile, isDark } = useChart();
  const partiesMap = usePartiesMap();
  const [now] = useState(() => Date.now());

  if (!donations.length) return null;

  const option = buildDonationStackedTimeseriesOption({
    donations,
    years,
    parties,
    partiesMap,
    country,
    locale: browserBasedLocale,
    backgroundColor,
    isMobile,
    isDark,
    now,
    limitToFirstDateYear,
    donationsHaveYearsOnly,
  });

  return (
    <ExpandableReactEchart
      height={DONATION_SUM_CHART_HEIGHT}
      feature="line"
      option={option}
      title={chartTitle}
      subtitle={subtitle}
      years={years}
    />
  );
};
