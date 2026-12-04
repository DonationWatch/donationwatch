"use client";
import type { Donation } from "@donationwatch/core/types/donation";
import type { Party } from "@donationwatch/core/types/party";

import { formatCompactCountryCurrency } from "@donationwatch/core/utils/formatter";
import { useState } from "react";

import {
  usePartiesMap,
  useRequiredCountryConfig,
} from "@/components/providers/country-provider";
import { useBrowserBasedLocale } from "@/hooks/use-browser-based-locale";
import { useChart } from "@/hooks/use-chart";
import { useClientTranslations } from "@/hooks/use-client-translations";

import { ExpandableReactEchart } from "./expandable-react-echart";
import {
  buildDonationStackedTimeseriesOption,
  buildDonationSumTimeseriesOption,
} from "./options/timeseries-options";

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
        })
      : undefined;

  const fullSubtitle = filteredEntriesSubtitle
    ? `${subtitle} ${filteredEntriesSubtitle}`
    : subtitle;

  return (
    <ExpandableReactEchart
      height={550}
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
      height={550}
      feature="line"
      option={option}
      title={chartTitle}
      subtitle={subtitle}
      years={years}
    />
  );
};
