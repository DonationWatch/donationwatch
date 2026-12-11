"use client";

import type { Party } from "@donationwatch/core/types/party";

import { PartyField } from "@donationwatch/core/types/party";
import { formatNumber } from "@donationwatch/core/utils/formatter";

import { useRequiredCountryConfig } from "@/components/providers/country-provider";
import { useBrowserBasedLocale } from "@/hooks/use-browser-based-locale";
import { resolveCssVarColor, useChart } from "@/hooks/use-chart";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";

import type { DonorConcentration } from "./options/donor-concentration-options";

import {
  ExpandableReactEchart,
  LoadingChartCard,
} from "./expandable-react-echart";
import { buildDonorParetoOption } from "./options/donor-concentration-options";

const DONOR_PARETO_CHART_HEIGHT = 420;

export const DonorParetoChartLoading = ({
  title,
  subtitle,
  years,
}: {
  title: string;
  subtitle: string;
  years?: string[];
}) => (
  <LoadingChartCard
    height={DONOR_PARETO_CHART_HEIGHT}
    heightMode="fixed"
    feature="bar"
    title={title}
    subtitle={subtitle}
    years={years}
  />
);

export const DonorParetoChart = ({
  title,
  subtitle,
  party,
  concentration,
  years,
}: {
  title: string;
  subtitle: string;
  party: Party;
  concentration: DonorConcentration;
  years: string[];
}) => {
  const country = useRequiredCountryConfig();
  const locale = useBrowserBasedLocale();
  const t = useTranslations("party.donor_concentration.chart");
  const { backgroundColor, isDark, isMobile } = useChart();

  if (!concentration.donors.length) return null;

  return (
    <ExpandableReactEchart
      height={DONOR_PARETO_CHART_HEIGHT}
      heightMode="fixed"
      title={title}
      subtitle={subtitle}
      years={years}
      feature="bar"
      option={buildDonorParetoOption({
        concentration,
        colors: {
          donor: party[PartyField.Color],
          unnamed: resolveCssVarColor("--color-zinc-400", "#9f9fa9"),
          share: isDark
            ? resolveCssVarColor("--color-zinc-300", "#d4d4d8")
            : resolveCssVarColor("--color-zinc-600", "#52525c"),
          half: resolveCssVarColor("--color-zinc-400", "#9f9fa9"),
        },
        labels: {
          amount: t("amount"),
          share: t("share"),
          donorRank: t("donor_rank"),
          otherDonors: (count) =>
            t("other_donors", {
              count,
              formattedCount: formatNumber(locale, count),
            }),
          unnamed: t("unnamed"),
          shareUpToHere: (share) => t("share_up_to_here", { share }),
        },
        backgroundColor,
        locale,
        country,
        isMobile,
      })}
    />
  );
};
