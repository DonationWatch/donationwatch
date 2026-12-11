"use client";

import { getCountryName } from "@donationwatch/core/utils/countries";
import { formatYearsRange } from "@donationwatch/core/utils/formatter";

import { DonationOriginBreakdown } from "@/components/donations/donation-origin";
import { useRouteDonationsContext } from "@/components/donations/route-donations-context";
import { useRequiredCountryConfig } from "@/components/providers/country-provider";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";

/** The breakdown, with a subtitle that follows the filtered years. */
export const YearsOriginBreakdown = () => {
  const country = useRequiredCountryConfig();
  const t = useTranslations();
  const tCountries = useTranslations("countries");
  const {
    state: { activeYears },
  } = useRouteDonationsContext();

  return (
    <DonationOriginBreakdown
      subtitle={t("origin.country.subtitle", {
        country: getCountryName(country, tCountries),
        years: formatYearsRange(activeYears),
      })}
    />
  );
};
