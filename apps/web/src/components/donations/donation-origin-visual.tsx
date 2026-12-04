"use client";
import type { Donation } from "@donationwatch/core/types/donation";
import type { Party } from "@donationwatch/core/types/party";

import { getCountryName } from "@donationwatch/core/utils/countries";
import { Map, Workflow } from "lucide-react";
import { useState } from "react";

import { DonationStateMap } from "@/components/charts/donation-state-map";
import { DonationStateSankey } from "@/components/charts/donation-state-sankey";
import { DynamicGeoJsonLoader } from "@/components/charts/dynamic-geojson-loader";
import { NavigationTab } from "@/components/layout/navigation-tab";
import { useRequiredCountryConfig } from "@/components/providers/country-provider";
import { TabList } from "@/components/tabs";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";

type ChartType = "map" | "sankey";
const DEFAULT_TYPE: ChartType = "map";

export const DonationOriginVisual = ({
  donations,
  years,
  parties,
  subtitle,
}: {
  donations: Donation[];
  years: string[];
  parties: Party[];
  subtitle: string;
}) => {
  const country = useRequiredCountryConfig();
  const t = useTranslations();
  const tCountries = useTranslations("countries");

  const [chartType, setChartType] = useState<ChartType>(DEFAULT_TYPE);

  return (
    <>
      <TabList>
        <NavigationTab
          icon={<Map size={16} />}
          label={t("origin.type.map")}
          isActive={chartType === "map"}
          onClick={() => setChartType("map")}
        />
        <NavigationTab
          icon={<Workflow size={16} />}
          label={t("donors.sankey.title")}
          isActive={chartType === "sankey"}
          onClick={() => setChartType("sankey")}
        />
      </TabList>

      <div className="my-4">
        {chartType === "map" ? (
          <DynamicGeoJsonLoader>
            <DonationStateMap
              donations={donations}
              years={years}
              parties={parties}
              title={t("origin.country.title", {
                country: getCountryName(country, tCountries),
              })}
              subtitle={subtitle}
            />
          </DynamicGeoJsonLoader>
        ) : (
          <DonationStateSankey
            donations={donations}
            parties={parties}
            years={years}
            title={t("origin.country.title", {
              country: getCountryName(country, tCountries),
            })}
            subtitle={subtitle}
          />
        )}
      </div>
    </>
  );
};
