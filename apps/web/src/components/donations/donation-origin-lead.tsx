import type { CountryConfig } from "@donationwatch/core/types/country-config";
import type { ConstLocale } from "@donationwatch/core/utils/locales";
import type { ReactNode } from "react";

import { TrackedCountry } from "@donationwatch/core/types/country";
import { getCountryName } from "@donationwatch/core/utils/countries";
import { getTranslations } from "next-intl/server";

import { ArticleSectionTitle } from "@/components/layout/article";

interface DonationOriginLeadProps {
  locale: ConstLocale;
  countryConfig: CountryConfig;
  as: "h1" | "h2";
  children?: ReactNode;
}

/** Server-rendered heading and intro of an origin overview page; `children` follow the intro. */
export const DonationOriginLead = async ({
  locale,
  countryConfig,
  as,
  children,
}: DonationOriginLeadProps) => {
  const [t, tCountries] = await Promise.all([
    getTranslations({ locale }),
    getTranslations({ locale, namespace: "countries" }),
  ]);
  const country = getCountryName(countryConfig, tCountries);

  return (
    <>
      <ArticleSectionTitle
        as={as}
        id={"sec-origin"}
        title={t("origin.detail.title")}
      />
      <p className="mb-6">{t("origin.detail.summary", { country })}</p>
      {countryConfig.id === TrackedCountry.austria ? (
        <p className="mb-6">{t("origin.detail.country.austria")}</p>
      ) : null}
      {children}
    </>
  );
};
