import type { TrackedCountry } from "@donationwatch/core/types/country";
import type { ConstLocale } from "@donationwatch/core/utils/locales";
import type { PropsWithChildren } from "react";

import { getParties } from "@donationwatch/data/loader/parties";
import { getCountryConfig } from "@donationwatch/data/queries/get-country-config";

import { ScopedIntl } from "@/components/i18n/scoped-intl";
import { CountryLayoutProviders } from "@/components/providers/country-layout-providers";
import { COUNTRY_SCOPE_NAMESPACES } from "@/i18n/scoped-messages";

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
  const [countryConfig, parties] = await Promise.all([
    getCountryConfig(country),
    getParties(country),
  ]);

  return (
    <ScopedIntl locale={locale} namespaces={COUNTRY_SCOPE_NAMESPACES}>
      <CountryLayoutProviders countryConfig={countryConfig} parties={parties}>
        {children}
      </CountryLayoutProviders>
    </ScopedIntl>
  );
};
