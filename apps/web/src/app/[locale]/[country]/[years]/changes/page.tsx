import type { Metadata } from "next";

import { getCountryName } from "@donationwatch/core/utils/countries";
import { Features, hasFeature } from "@donationwatch/core/utils/features";
import {
  formatCompactCountryCurrency,
  formatYearsRange,
} from "@donationwatch/core/utils/formatter";
import { hasYearSums } from "@donationwatch/core/utils/party";
import { deserializeYears } from "@donationwatch/core/utils/serializers";
import {
  isValidCountry,
  isValidLocale,
  isValidMetadataLocale,
} from "@donationwatch/core/utils/validate";
import { getPartyYearStatsByYear } from "@donationwatch/data/loader/party-year-stats";
import { getCountryConfig } from "@donationwatch/data/queries/get-country-config";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound, redirect } from "next/navigation";

import {
  RouteDonationsAlert,
  RouteDonationsGate,
  RouteDonationsReady,
  YearsRouteDonationsProvider,
} from "@/components/donations/route-donations-context";
import {
  Article,
  ArticleSectionTitle,
  ArticleSectionWrapper,
} from "@/components/layout/article";
import Loading from "@/components/loading/loading";
import { generateAlternates } from "@/utils/meta";
import { notFoundMetadata } from "@/utils/not-found-metadata";

import { YearsChangesTable } from "./_components/years-changes-table";

export async function generateMetadata(
  props: PageProps<"/[locale]/[country]/[years]/changes">,
): Promise<Metadata> {
  const params = await props.params;

  if (!isValidMetadataLocale(params.locale)) return notFoundMetadata;
  if (!isValidCountry(params.country)) return notFoundMetadata;

  setRequestLocale(params.locale);

  const locale = params.locale;
  const country = params.country;
  const years = params.years;

  const [t, tCountries, tPageTitle, countryConfig] = await Promise.all([
    getTranslations({ locale }),
    getTranslations({ locale, namespace: "countries" }),
    getTranslations({ locale, namespace: "page_title" }),
    getCountryConfig(country),
  ]);

  const countryName = getCountryName(countryConfig, tCountries);
  const deserializedYears = deserializeYears(years);
  const yearRange = formatYearsRange(deserializedYears);

  const description = t(
    hasFeature(countryConfig, Features.Donors)
      ? "changes.description"
      : "changes.description_total",
    {
      country: countryName,
      year: yearRange,
      minAmount: formatCompactCountryCurrency(
        locale,
        countryConfig.minPublicDonationAmount,
        countryConfig,
      ),
    },
  );

  return {
    title: tPageTitle("years.changes", {
      year: yearRange,
      country: countryName,
    }),
    description,
    alternates: generateAlternates(`${country}/${years}/changes`),
    robots: {
      index: false,
      follow: true,
    },
  };
}

export default async function ChangesPage(
  props: PageProps<"/[locale]/[country]/[years]/changes">,
) {
  const params = await props.params;

  if (!isValidLocale(params.locale)) return notFound();
  if (!isValidCountry(params.country)) return notFound();
  setRequestLocale(params.locale);

  const { locale, country } = params;
  const years = deserializeYears(params.years);

  const [t, partySums] = await Promise.all([
    getTranslations({ locale }),
    getPartyYearStatsByYear(country),
  ]);

  if (!hasYearSums(partySums, years)) {
    return redirect(
      `/${params.locale}/${params.country}/${params.years}/overview`,
    );
  }

  const title = t("changes.detail.title");
  const tocTitle = t("changes.detail.toc_title");
  const summary = t("changes.detail.summary");

  const lead = (
    <>
      <ArticleSectionTitle
        as={"h1"}
        id={"sec-years-changes"}
        title={title}
        tocTitle={tocTitle}
      />
      <p className="mb-6">{summary}</p>
    </>
  );

  return (
    <Article>
      <YearsRouteDonationsProvider years={years}>
        <ArticleSectionWrapper id={"sec-years-changes"}>
          <RouteDonationsGate
            fallback={
              <>
                {lead}
                <RouteDonationsAlert className="mb-6" />
              </>
            }
          >
            <RouteDonationsReady
              fallback={
                <>
                  {lead}
                  <Loading heightClass="h-[80vh]" />
                </>
              }
            >
              <YearsChangesTable
                title={title}
                tocTitle={tocTitle}
                description={summary}
              />
            </RouteDonationsReady>
          </RouteDonationsGate>
        </ArticleSectionWrapper>
      </YearsRouteDonationsProvider>
    </Article>
  );
}
