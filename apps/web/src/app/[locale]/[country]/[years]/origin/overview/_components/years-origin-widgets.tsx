"use client";

import { getCountryName } from "@donationwatch/core/utils/countries";
import { formatYearsRange } from "@donationwatch/core/utils/formatter";

import {
  DonationOriginBreakdown,
  DonationOriginSumText,
} from "@/components/donations/donation-origin";
import { useRouteDonationsContext } from "@/components/donations/route-donations-context";
import { useRequiredCountryConfig } from "@/components/providers/country-provider";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";

export const YearsOriginSumText = () => {
  const {
    state: { donations, activeYears, activeParties },
  } = useRouteDonationsContext();

  return (
    <DonationOriginSumText
      years={activeYears}
      parties={activeParties}
      donations={donations}
    />
  );
};

export const YearsOriginBreakdown = () => {
  const country = useRequiredCountryConfig();
  const t = useTranslations();
  const tCountries = useTranslations("countries");
  const {
    state: { donations, activeYears, activeParties },
  } = useRouteDonationsContext();

  return (
    <DonationOriginBreakdown
      years={activeYears}
      parties={activeParties}
      donations={donations}
      subtitle={t("origin.country.subtitle", {
        country: getCountryName(country, tCountries),
        years: formatYearsRange(activeYears),
      })}
    />
  );
};
