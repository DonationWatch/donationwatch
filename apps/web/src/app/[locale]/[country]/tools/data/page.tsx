import type { Metadata } from "next";

import {
  BASE_URL,
  BMAC_URL,
  CONTACT_MAIL,
} from "@donationwatch/core/utils/config";
import { COUNTRIES, getCountryName } from "@donationwatch/core/utils/countries";
import { formatYearsRange } from "@donationwatch/core/utils/formatter";
import { LOCALES } from "@donationwatch/core/utils/locales";
import {
  dataLicenseFor,
  sourceNoticeFor,
} from "@donationwatch/core/utils/source-terms";
import {
  isValidCountry,
  isValidLocale,
} from "@donationwatch/core/utils/validate";
import { getCountryConfig } from "@donationwatch/data/queries/get-country-config";
import { Button } from "@donationwatch/ui/components/button";
import { Mail } from "lucide-react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";

import { DataDate } from "@/components/data-date";
import { DataExport } from "@/components/data-export";
import { CountryScopedIntl } from "@/components/i18n/scoped-intl";
import {
  ArticleHeader,
  ArticleLead,
  ArticleSection,
  ArticleTitle,
  ArticleWithToc,
} from "@/components/layout/article";
import { DatasetSchema } from "@/components/schema";
import { SourceTerms } from "@/components/source-terms";
import { ExternalTextLink, TextAnchor, TextLink } from "@/components/text-link";
import { Translation } from "@/components/translation";
import { dataDateFor } from "@/utils/data-date";
import { generateAlternates } from "@/utils/meta";
import { notFoundMetadata } from "@/utils/not-found-metadata";

export const dynamicParams = false;

export async function generateStaticParams() {
  return [...COUNTRIES].flatMap((country) =>
    LOCALES.map((locale) => ({ locale, country })),
  );
}

export async function generateMetadata(
  props: PageProps<"/[locale]/[country]/tools/data">,
): Promise<Metadata> {
  const params = await props.params;

  if (!isValidLocale(params.locale)) return notFoundMetadata;
  if (!isValidCountry(params.country)) return notFoundMetadata;
  setRequestLocale(params.locale);

  const { country } = params;

  const [tExport, tCountries, countryConfig] = await Promise.all([
    getTranslations({
      locale: params.locale,
      namespace: "export",
    }),
    getTranslations({
      locale: params.locale,
      namespace: "countries",
    }),
    getCountryConfig(country),
  ]);
  const localizedCountryName = getCountryName(countryConfig, tCountries);

  return {
    title: `${tExport("title")} - ${localizedCountryName}`,
    description: tExport("p0", {
      country: localizedCountryName,
      license: dataLicenseFor(country).name,
    }),
    alternates: generateAlternates(`${country}/tools/data`),
  };
}

export default async function Page(
  props: PageProps<"/[locale]/[country]/tools/data">,
) {
  const params = await props.params;

  if (!isValidLocale(params.locale)) return notFound();
  if (!isValidCountry(params.country)) return notFound();
  setRequestLocale(params.locale);

  const { locale, country } = params;

  const [tExport, tCountries, tNavigation, countryConfig] = await Promise.all([
    getTranslations({ locale, namespace: "export" }),
    getTranslations({ locale, namespace: "countries" }),
    getTranslations({ locale, namespace: "navigation" }),
    getCountryConfig(country),
  ]);
  const localizedCountryName = getCountryName(countryConfig, tCountries);
  const firstYear = countryConfig.years.at(0);
  const lastYear = countryConfig.years.at(-1);
  const yearsRange = formatYearsRange(countryConfig.years);
  const dataLicense = dataLicenseFor(country);

  return (
    <CountryScopedIntl locale={params.locale} namespaces={["citation"]}>
      <DatasetSchema
        name={`${tExport("title")} - ${localizedCountryName}`}
        description={tExport("p0", {
          country: localizedCountryName,
          license: dataLicense.name,
        })}
        url={`${BASE_URL}/${locale}/${country}/tools/data`}
        temporalCoverage={
          firstYear && lastYear && firstYear !== lastYear
            ? `${firstYear}/${lastYear}`
            : (firstYear ?? "")
        }
        spatialCoverage={localizedCountryName}
        sourceUrl={countryConfig.source.url}
        license={dataLicense.url}
        dateModified={dataDateFor(country)}
      />
      <ArticleWithToc
        tocHeader={{
          label: localizedCountryName,
          title: tExport("title"),
          subtitle: countryConfig.source.name,
          stats: yearsRange,
        }}
      >
        <ArticleHeader>
          <ArticleTitle>{tExport("title")}</ArticleTitle>
          <p className="text-muted-foreground text-sm">
            <DataDate locale={locale} country={country} />
          </p>
          <ArticleLead>
            <p>
              <Translation
                t={tExport}
                translationId={"p0"}
                variables={{
                  country: localizedCountryName,
                  license: (
                    <ExternalTextLink href={dataLicense.url}>
                      {dataLicense.name}
                    </ExternalTextLink>
                  ),
                }}
              />
            </p>
          </ArticleLead>
        </ArticleHeader>

        <ArticleSection id="sec-download" title={tExport("sections.download")}>
          <div className="space-y-4">
            <p>
              <Translation
                t={tExport}
                translationId={"p1"}
                variables={{
                  source: (
                    <ExternalTextLink href={countryConfig.source.url}>
                      {countryConfig.source.name}
                    </ExternalTextLink>
                  ),
                  methodology: (
                    <TextLink
                      href={`/${locale}/${countryConfig.id}/methodology`}
                    >
                      {tNavigation("methodology")}
                    </TextLink>
                  ),
                }}
              />
            </p>
            <SourceTerms locale={locale} country={country} />
            <DataExport
              locale={locale}
              notice={sourceNoticeFor(country, {
                dataDate: dataDateFor(country),
                source: countryConfig.source,
              })}
            />
          </div>
        </ArticleSection>

        <ArticleSection id="sec-community" title={tExport("community.title")}>
          <div className="space-y-4">
            <p>
              <Translation
                t={tExport}
                translationId={"community.share"}
                variables={{
                  email: (
                    <TextAnchor
                      href={`mailto:${CONTACT_MAIL}?subject=DonationWatch%20Data%20Project`}
                    >
                      {CONTACT_MAIL}
                    </TextAnchor>
                  ),
                }}
              />
            </p>
            <p>{tExport("community.support")}</p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button
                variant="secondary"
                size="lg"
                nativeButton={false}
                className="border-none bg-yellow-400 px-3 text-black shadow-sm hover:bg-yellow-500 dark:bg-yellow-400 dark:hover:bg-yellow-500"
                render={
                  <a href={BMAC_URL} target="_blank" rel="noopener noreferrer">
                    {tNavigation("support_us")}
                  </a>
                }
              />
              <Button
                variant="outline"
                size="lg"
                nativeButton={false}
                className="px-3"
                render={
                  <a
                    href={`mailto:${CONTACT_MAIL}?subject=DonationWatch%20Data%20Project`}
                  >
                    <Mail aria-hidden="true" />
                    {tExport("community.email_cta")}
                  </a>
                }
              />
            </div>
            <p>
              <Translation
                t={tExport}
                translationId={"community.enterprise"}
                variables={{
                  link: (
                    <TextLink href={`/${locale}/enterprise`}>
                      {tNavigation("enterprise")}
                    </TextLink>
                  ),
                }}
              />
            </p>
          </div>
        </ArticleSection>
      </ArticleWithToc>
    </CountryScopedIntl>
  );
}
