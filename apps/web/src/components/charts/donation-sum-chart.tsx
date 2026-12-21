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

type YearsTranslations = ReturnType<typeof useClientTranslations<"years">>;

/** Subtitle note that year-only donations appear on 31 December. */
const yearOnlyNote = (
  tYears: YearsTranslations,
  locale: Parameters<typeof formatCompactCountryCurrency>[0],
  country: Parameters<typeof formatCompactCountryCurrency>[2],
  { count, sum }: { count: number; sum: number },
) =>
  count > 0
    ? tYears("no_date_year_end", {
        sum: formatCompactCountryCurrency(locale, sum, country),
        count,
        formattedCount: formatNumber(locale, count),
      })
    : undefined;

const withNote = (subtitle: string, note: string | undefined) =>
  note ? `${subtitle} ${note}` : subtitle;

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

  const { option, yearOnlyDonationCount, yearOnlyDonationSum } =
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
      formatYearOnly: (year) => tYears("no_exact_date", { year }),
    });

  const fullSubtitle = withNote(
    subtitle,
    yearOnlyNote(tYears, browserBasedLocale, country, {
      count: yearOnlyDonationCount,
      sum: yearOnlyDonationSum,
    }),
  );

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
  const tYears = useClientTranslations("years");
  const partiesMap = usePartiesMap();
  const [now] = useState(() => Date.now());

  if (!donations.length) return null;

  const { option, yearOnlyDonationCount, yearOnlyDonationSum } =
    buildDonationStackedTimeseriesOption({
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
      formatYearOnly: (year) => tYears("no_exact_date", { year }),
    });

  // When every donation has only a year, the chart shows years and needs no note.
  const fullSubtitle = donationsHaveYearsOnly
    ? subtitle
    : withNote(
        subtitle,
        yearOnlyNote(tYears, browserBasedLocale, country, {
          count: yearOnlyDonationCount,
          sum: yearOnlyDonationSum,
        }),
      );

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
