import type { TrackedCountry } from "@donationwatch/core/types/country";
import type { ConstLocale } from "@donationwatch/core/utils/locales";
import type { PropsWithChildren } from "react";

import { getParties } from "@donationwatch/data/loader/parties";
import { getCountryConfig } from "@donationwatch/data/queries/get-country-config";

import { CountryLayoutProviders } from "@/components/providers/country-layout-providers";
import { getMessagesForLocale } from "@/utils/i18n-loader";
import { pick } from "@/utils/i18n-pick";

/**
 * Scopes everything inside to one country: the sidebar, search, header and
 * filters read it from context. Used by the `[country]` layout and by
 * country-free routes that still belong to one country, such as a donation
 * page.
 */
export const CountryScope = async ({
  country,
  locale,
  children,
}: PropsWithChildren<{
  country: TrackedCountry;
  locale: ConstLocale;
}>) => {
  const [countryConfig, parties, messages] = await Promise.all([
    getCountryConfig(country),
    getParties(country),
    getMessagesForLocale(locale),
  ]);

  return (
    <CountryLayoutProviders
      countryConfig={countryConfig}
      parties={parties}
      filterMessages={pick(messages, ["donation_type", "donor_type"])}
    >
      {children}
    </CountryLayoutProviders>
  );
};
