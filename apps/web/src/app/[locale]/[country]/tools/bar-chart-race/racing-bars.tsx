"use client";
import { Suspense } from "react";

import Loading from "@/components/loading/loading";
import { useRequiredCountryConfig } from "@/components/providers/country-provider";
import { useDonationsByYears } from "@/hooks/use-api";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";

import { RacingBarsContent } from "./racing-bars-content";

export const RacingBars = () => {
  const countryConfig = useRequiredCountryConfig();
  const t = useTranslations("data");

  // Always load ALL years
  const {
    data: allDonations,
    error,
    isLoading,
  } = useDonationsByYears(countryConfig, countryConfig.years);

  if (isLoading) return <Loading />;

  if (error) return <div>{t("error")}</div>;

  return (
    <Suspense fallback={<Loading />}>
      <RacingBarsContent allDonations={allDonations} />
    </Suspense>
  );
};
