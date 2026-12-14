"use client";

import type { Donation } from "@donationwatch/core/types/donation";
import type { Party } from "@donationwatch/core/types/party";

import { currentYear } from "@donationwatch/core/utils/date";
import { useState } from "react";

import { useRequiredCountryConfig } from "@/components/providers/country-provider";
import { useBrowserBasedLocale } from "@/hooks/use-browser-based-locale";
import { useChart } from "@/hooks/use-chart";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";

import { ExpandableReactEchart } from "./expandable-react-echart";
import { buildDonorTypesPerYearOption } from "./options/donor-types-per-year-options";

/** Stacked bars of a party's donations per year, split by donor type. */
export const DonorTypesPerYearChart = ({
  title,
  subtitle,
  donations,
  party,
  height,
}: {
  title: string;
  subtitle: string;
  donations: Donation[];
  party: Party;
  height: number;
}) => {
  const country = useRequiredCountryConfig();
  const t = useTranslations();
  const locale = useBrowserBasedLocale();
  const { backgroundColor, isMobile } = useChart();
  const [thisYear] = useState(() => currentYear());

  if (!donations.length) return null;

  const { option, years } = buildDonorTypesPerYearOption({
    donations,
    party,
    labels: {
      donorType: (type) => t(`donor_type.${type}`),
      incompleteYear: t("party.donor_types.per_year.incomplete_year"),
      total: (sum) => t("party.donor_types.per_year.total", { sum }),
    },
    currentYear: thisYear,
    backgroundColor,
    locale,
    country,
    isMobile,
  });

  return (
    <ExpandableReactEchart
      height={height}
      title={title}
      subtitle={subtitle}
      years={years}
      feature="bar"
      option={option}
    />
  );
};
