import type { Metadata } from "next";

import { THUMBNAIL_PREFIX } from "@donationwatch/core/utils/config";
import {
  COUNTRIES,
  getCountryName,
  getReferencingCountryName,
} from "@donationwatch/core/utils/countries";
import { formatYearsRange } from "@donationwatch/core/utils/formatter";
import {
  isValidCountry,
  isValidLocale,
} from "@donationwatch/core/utils/validate";
import { getCountryConfig } from "@donationwatch/data/queries/get-country-config";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";

import { DonationFilterSheet } from "@/components/donations-filter/donation-filter-sheet";
import { CountryFooter } from "@/components/layout/country-footer";
import { SiteShell } from "@/components/layout/site-shell";
import { StickyFooter } from "@/components/layout/sticky-footer";
import { CountryScope } from "@/components/providers/country-scope";
import { baseOpenGraph, baseTwitter } from "@/utils/meta";
import { notFoundMetadata } from "@/utils/not-found-metadata";

export async function generateStaticParams() {
  return [...COUNTRIES].map((country) => ({ country }));
}

export async function generateMetadata(
  props: LayoutProps<"/[locale]/[country]">,
): Promise<Metadata> {
  const { locale, country } = await props.params;

  if (!isValidLocale(locale)) return notFoundMetadata;
  if (!isValidCountry(country)) return notFoundMetadata;
  setRequestLocale(locale);

  const [t, tHome, tPageTitle, tCountries, tRefCountries, countryConfig] =
    await Promise.all([
      getTranslations({ locale }),
      getTranslations({ locale, namespace: "home" }),
      getTranslations({ locale, namespace: "page_title" }),
      getTranslations({ locale, namespace: "countries" }),
      getTranslations({ locale, namespace: "ref_countries" }),
      getCountryConfig(country),
    ]);

  const countryName = getCountryName(countryConfig, tCountries);
  const title = {
    template: `%s | DonationWatch`,
    default: `${tPageTitle("country", { country: countryName })} | DonationWatch`,
  };

  const description = `${tHome("hero.subtitle", {
    country: getReferencingCountryName(countryConfig, tRefCountries),
  })} — ${t("years.subtitle", {
    country: countryName,
    years: formatYearsRange(countryConfig.years),
  })} ${t("description")}`;

  const imageUrl = `${THUMBNAIL_PREFIX}/${locale}/${country}/cover.png`;

  return {
    title,
    description,
    openGraph: baseOpenGraph({
      locale,
      images: [{ url: imageUrl, width: 800, height: 418 }],
    }),
    twitter: baseTwitter({
      card: "summary_large_image",
      images: [imageUrl],
    }),
  };
}

export default async function CountryRootLayout(
  props: LayoutProps<"/[locale]/[country]">,
) {
  const params = await props.params;

  if (!isValidCountry(params.country)) return notFound();
  if (!isValidLocale(params.locale)) return notFound();
  setRequestLocale(params.locale);

  const { locale, country } = params;
  const { children } = props;

  return (
    <CountryScope country={country} locale={locale}>
      <SiteShell.Frame>
        <SiteShell.Content>
          <SiteShell.Page>{children}</SiteShell.Page>
          <CountryFooter country={country} locale={locale} />
        </SiteShell.Content>
        <DonationFilterSheet />
        <SiteShell.Footer locale={locale} />
        <StickyFooter />
      </SiteShell.Frame>
    </CountryScope>
  );
}
