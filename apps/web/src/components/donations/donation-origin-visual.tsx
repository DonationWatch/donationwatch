"use client";
import type { Donation } from "@donationwatch/core/types/donation";
import type { Party } from "@donationwatch/core/types/party";

import { Map, Workflow } from "lucide-react";
import { useState } from "react";

import {
  DonationStateMap,
  DonationStateMapLoading,
} from "@/components/charts/donation-state-map";
import { DonationStateSankey } from "@/components/charts/donation-state-sankey";
import { GeoJsonLoader } from "@/components/charts/geojson-loader";
import { NavigationTab } from "@/components/layout/navigation-tab";
import { TabList } from "@/components/tabs";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";

type ChartType = "map" | "sankey";
const DEFAULT_TYPE: ChartType = "map";

const DonationOriginTabs = ({
  chartType,
  onChange,
}: {
  chartType: ChartType;
  onChange?: (chartType: ChartType) => void;
}) => {
  const t = useTranslations();

  return (
    <TabList>
      <NavigationTab
        icon={<Map size={16} />}
        label={t("origin.type.map")}
        isActive={chartType === "map"}
        onClick={onChange ? () => onChange("map") : undefined}
      />
      <NavigationTab
        icon={<Workflow size={16} />}
        label={t("donors.sankey.title")}
        isActive={chartType === "sankey"}
        onClick={onChange ? () => onChange("sankey") : undefined}
      />
    </TabList>
  );
};

interface DonationOriginVisualLoadingProps {
  title: string;
  subtitle: string;
  years?: string[];
}

/** Height-matched shell of `DonationOriginVisual` (tabs and map card) while donations or the map load. */
export const DonationOriginVisualLoading = ({
  title,
  subtitle,
  years,
}: DonationOriginVisualLoadingProps) => (
  <>
    <DonationOriginTabs chartType={DEFAULT_TYPE} />
    <div className="my-4">
      <DonationStateMapLoading
        title={title}
        subtitle={subtitle}
        years={years}
      />
    </div>
  </>
);

export const DonationOriginVisual = ({
  donations,
  years,
  parties,
  title,
  subtitle,
}: {
  donations: Donation[];
  years: string[];
  parties: Party[];
  title: string;
  subtitle: string;
}) => {
  const [chartType, setChartType] = useState<ChartType>(DEFAULT_TYPE);

  return (
    <>
      <DonationOriginTabs chartType={chartType} onChange={setChartType} />

      <div className="my-4">
        {chartType === "map" ? (
          <GeoJsonLoader
            fallback={
              <DonationStateMapLoading
                title={title}
                subtitle={subtitle}
                years={years}
              />
            }
          >
            <DonationStateMap
              donations={donations}
              years={years}
              parties={parties}
              title={title}
              subtitle={subtitle}
            />
          </GeoJsonLoader>
        ) : (
          <DonationStateSankey
            donations={donations}
            parties={parties}
            years={years}
            title={title}
            subtitle={subtitle}
          />
        )}
      </div>
    </>
  );
};
