"use client";

import { useRequiredCountryConfig } from "@/components/providers/country-provider";
import { useBrowserBasedLocale } from "@/hooks/use-browser-based-locale";
import { resolveCssVarColor, useChart } from "@/hooks/use-chart";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";

import {
  ExpandableReactEchart,
  LoadingChartCard,
} from "./expandable-react-echart";
import {
  buildDonorChurnOption,
  type DonorChurnColors,
  type DonorChurnYear,
} from "./options/donor-churn-options";

// Inflow/outflow cohort palette (emerald/teal for gained, zinc for stayed,
// rose for lost). Tailwind v4 CSS variables only exist when the site uses that
// utility, so each color includes its hex fallback.
const churnColors = (isDark: boolean): DonorChurnColors =>
  isDark
    ? {
        new: resolveCssVarColor("--color-emerald-400", "#00d492"),
        cameBack: resolveCssVarColor("--color-teal-600", "#009689"),
        stayed: resolveCssVarColor("--color-zinc-400", "#9f9fa9"),
        lost: resolveCssVarColor("--color-rose-400", "#ff637e"),
      }
    : {
        new: resolveCssVarColor("--color-emerald-600", "#009966"),
        cameBack: resolveCssVarColor("--color-teal-400", "#00d5be"),
        stayed: resolveCssVarColor("--color-zinc-500", "#71717b"),
        lost: resolveCssVarColor("--color-rose-500", "#ff2056"),
      };

const DONOR_CHURN_CHART_HEIGHT = 420;

export const DonorChurnChartLoading = ({
  title,
  subtitle,
  years,
}: {
  title: string;
  subtitle: string;
  years?: string[];
}) => (
  <LoadingChartCard
    height={DONOR_CHURN_CHART_HEIGHT}
    heightMode="fixed"
    feature="bar"
    title={title}
    subtitle={subtitle}
    years={years}
  />
);

export const DonorChurnChart = ({
  title,
  subtitle,
  rows,
}: {
  title: string;
  subtitle: string;
  rows: DonorChurnYear[];
}) => {
  const country = useRequiredCountryConfig();
  const locale = useBrowserBasedLocale();
  const t = useTranslations("party.donor_churn.chart");
  const { backgroundColor, isDark, isMobile } = useChart();

  if (!rows.length) return null;

  return (
    <ExpandableReactEchart
      height={DONOR_CHURN_CHART_HEIGHT}
      heightMode="fixed"
      title={title}
      subtitle={subtitle}
      years={rows.map((r) => r.year)}
      feature="bar"
      option={buildDonorChurnOption({
        rows,
        colors: churnColors(isDark),
        labels: {
          new: t("new"),
          stayed: t("stayed"),
          cameBack: t("came_back"),
          lost: t("lost"),
          incompleteYear: t("incomplete_year"),
          netChange: (net, formattedNet) =>
            t("net_change", { net, formattedNet }),
          lostSum: (sum) => t("lost_sum", { sum }),
        },
        backgroundColor,
        locale,
        country,
        isMobile,
      })}
    />
  );
};
