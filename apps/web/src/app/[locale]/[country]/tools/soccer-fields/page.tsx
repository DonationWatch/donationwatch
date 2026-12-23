import type { Metadata } from "next";

import { getCountryName } from "@donationwatch/core/utils/countries";
import { Features, hasFeature } from "@donationwatch/core/utils/features";
import { LOCALES } from "@donationwatch/core/utils/locales";
import {
  isValidCountry,
  isValidLocale,
  isValidMetadataLocale,
} from "@donationwatch/core/utils/validate";
import { getCountryConfig } from "@donationwatch/data/queries/get-country-config";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";

import { CountryScopedIntl } from "@/components/i18n/scoped-intl";
import {
  ArticleHeader,
  ArticleLead,
  ArticleTitle,
  WideArticle,
} from "@/components/layout/article";
import { generateAlternates } from "@/utils/meta";
import { notFoundMetadata } from "@/utils/not-found-metadata";

import { MeasureNotes } from "./measure-notes";
import { SoccerFields } from "./soccer-fields";

export const dynamicParams = false;

export async function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata(
  props: PageProps<"/[locale]/[country]/tools/soccer-fields">,
): Promise<Metadata> {
  const params = await props.params;

  if (!isValidLocale(params.locale)) return notFoundMetadata;
  if (!isValidCountry(params.country)) return notFoundMetadata;
  setRequestLocale(params.locale);

  const { country } = params;

  const [t, tCountries, countryConfig] = await Promise.all([
    getTranslations({ locale: params.locale, namespace: "soccer_fields" }),
    getTranslations({ locale: params.locale, namespace: "countries" }),
    getCountryConfig(country),
  ]);
  const countryName = getCountryName(countryConfig, tCountries);

  return {
    title: t("heading", { country: countryName }),
    description: t("description", { country: countryName }),
    alternates: generateAlternates(`${country}/tools/soccer-fields`),
  };
}

export default async function Page(
  props: PageProps<"/[locale]/[country]/tools/soccer-fields">,
) {
  const params = await props.params;

  if (!isValidMetadataLocale(params.locale)) return notFound();
  if (!isValidCountry(params.country)) return notFound();
  setRequestLocale(params.locale);

  const [t, tCountries, countryConfig] = await Promise.all([
    getTranslations({ locale: params.locale, namespace: "soccer_fields" }),
    getTranslations({ locale: params.locale, namespace: "countries" }),
    getCountryConfig(params.country),
  ]);

  if (!hasFeature(countryConfig, Features.Donors)) {
    return notFound();
  }

  return (
    <CountryScopedIntl
      locale={params.locale}
      namespaces={["soccer_fields", "chart", "bar_chart_race"]}
    >
      <WideArticle>
        <ArticleHeader>
          <ArticleTitle>
            {t("heading", {
              country: getCountryName(countryConfig, tCountries),
            })}
          </ArticleTitle>
          <ArticleLead>
            <p>{t("lead")}</p>
            <p className="text-sm">{t("note")}</p>
          </ArticleLead>
        </ArticleHeader>
        <SoccerFields />
        <MeasureNotes locale={params.locale} country={countryConfig} />
      </WideArticle>
    </CountryScopedIntl>
  );
}
