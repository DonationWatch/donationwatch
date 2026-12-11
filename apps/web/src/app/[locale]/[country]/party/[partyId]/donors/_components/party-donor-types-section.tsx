"use client";

import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { PartyField } from "@donationwatch/core/types/party";
import { getCountryName } from "@donationwatch/core/utils/countries";
import { ChartColumnStacked, LayoutDashboard } from "lucide-react";
import { useState } from "react";

import type { ChartFeature } from "@/components/charts/echart";

import { DonorTypesPerYearChart } from "@/components/charts/donor-types-per-year-chart";
import { DonorTypesTreemap } from "@/components/charts/donor-types-treemap";
import { LoadingChartCard } from "@/components/charts/expandable-react-echart";
import { RouteDonationsReady } from "@/components/donations/route-donations-context";
import { ArticleSection } from "@/components/layout/article";
import { NavigationTab } from "@/components/layout/navigation-tab";
import {
  PartyDonorTypeAnswerText,
  PartyDonorTypeFindings,
  PartyDonorTypeIntro,
  summarizePartyDonorTypes,
} from "@/components/parties/part-donor-type-text";
import { usePartyDonations } from "@/components/parties/party-donations-context";
import { useRequiredCountryConfig } from "@/components/providers/country-provider";
import { TabList } from "@/components/tabs";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";

const SECTION_ID = "sec-party-donor-types";

type ChartView = "per_year" | "treemap";
// The per-year view shows the trend the answer sentence talks about
const DEFAULT_VIEW: ChartView = "per_year";
const VIEW_ORDER: ChartView[] = ["per_year", "treemap"];
// One height for both views, so switching tabs doesn't shift the page
const CHART_HEIGHT = 600;

interface ChartViewConfig {
  icon: LucideIcon;
  title: string;
  subtitle: string;
  feature: ChartFeature;
  chart: ReactNode;
}

/** Breakdown of a party's donations by donor type. */
export const PartyDonorTypesSection = () => {
  const {
    state: { donations },
    meta: { party, ssrStats },
  } = usePartyDonations();
  const country = useRequiredCountryConfig();
  const t = useTranslations("party.donor_types");
  const tCountries = useTranslations("countries");
  const [view, setView] = useState<ChartView>(DEFAULT_VIEW);

  const { entries, totalSum } = summarizePartyDonorTypes(
    party,
    donations,
    ssrStats?.donorTypes,
  );

  const partyName = party[PartyField.Short];
  const subtitleVariables = {
    party: partyName,
    country: getCountryName(country, tCountries),
  };
  const perYearTitle = t("per_year.title", { party: partyName });
  const perYearSubtitle = t("per_year.description", subtitleVariables);
  const treemapTitle = t("treemap.title", { party: partyName });
  const treemapSubtitle = t("treemap.description", subtitleVariables);

  const views: Record<ChartView, ChartViewConfig> = {
    per_year: {
      icon: ChartColumnStacked,
      title: perYearTitle,
      subtitle: perYearSubtitle,
      feature: "bar",
      chart: (
        <DonorTypesPerYearChart
          party={party}
          title={perYearTitle}
          subtitle={perYearSubtitle}
          donations={donations}
          height={CHART_HEIGHT}
        />
      ),
    },
    treemap: {
      icon: LayoutDashboard,
      title: treemapTitle,
      subtitle: treemapSubtitle,
      feature: "treemap",
      chart: (
        <DonorTypesTreemap
          parties={[party]}
          height={CHART_HEIGHT}
          title={treemapTitle}
          subtitle={treemapSubtitle}
          donations={donations}
        />
      ),
    },
  };
  const active = views[view];

  return (
    <ArticleSection id={SECTION_ID} title={t("title")}>
      <div className="mb-8 flex min-w-0 flex-col gap-6">
        <PartyDonorTypeAnswerText />
        <PartyDonorTypeIntro party={party} typeCount={entries.length} />
        <div>
          <TabList>
            {VIEW_ORDER.map((key) => {
              const Icon = views[key].icon;
              return (
                <NavigationTab
                  key={key}
                  icon={<Icon size={16} />}
                  label={t(`tabs.${key}`)}
                  isActive={view === key}
                  onClick={() => setView(key)}
                />
              );
            })}
          </TabList>
          <div className="mt-4">
            <RouteDonationsReady
              fallback={
                <LoadingChartCard
                  height={CHART_HEIGHT}
                  title={active.title}
                  subtitle={active.subtitle}
                  feature={active.feature}
                />
              }
            >
              {active.chart}
            </RouteDonationsReady>
          </div>
        </div>
        <PartyDonorTypeFindings entries={entries} totalSum={totalSum} />
      </div>
    </ArticleSection>
  );
};
