"use client";
import { Suspense } from "react";

import { EChartsRacingBarsLoading } from "@/components/charts/echarts-racing-bars";
import { useRequiredCountryConfig } from "@/components/providers/country-provider";
import { useDonationsByYears } from "@/hooks/use-api";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";

import { RacingBarsChart, RacingBarsControls } from "./racing-bars-content";
import {
  RacingBarsDefaultParamsProvider,
  RacingBarsUrlParamsProvider,
} from "./racing-bars-params";

/** The bar chart race with its default selection, before the URL can be read. */
const RacingBarsLoading = () => (
  <RacingBarsDefaultParamsProvider>
    <div className="flex flex-col gap-4">
      <RacingBarsControls />
      <EChartsRacingBarsLoading />
    </div>
  </RacingBarsDefaultParamsProvider>
);

export const RacingBars = () => {
  const countryConfig = useRequiredCountryConfig();
  const tData = useTranslations("data");

  // Always load ALL years
  const { data: allDonations, error } = useDonationsByYears(
    countryConfig,
    countryConfig.years,
  );

  return (
    <Suspense fallback={<RacingBarsLoading />}>
      <RacingBarsUrlParamsProvider>
        <div className="flex flex-col gap-4">
          <RacingBarsControls />
          {error ? (
            <div>{tData("error")}</div>
          ) : allDonations ? (
            <RacingBarsChart allDonations={allDonations} />
          ) : (
            <EChartsRacingBarsLoading />
          )}
        </div>
      </RacingBarsUrlParamsProvider>
    </Suspense>
  );
};
