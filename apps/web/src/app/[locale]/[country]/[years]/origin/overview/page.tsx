import type { Metadata } from "next";

import { getCountryName } from "@donationwatch/core/utils/countries";
import { formatYearsRange } from "@donationwatch/core/utils/formatter";
import { deserializeYears } from "@donationwatch/core/utils/serializers";
import {
  isValidCountry,
  isValidLocale,
} from "@donationwatch/core/utils/validate";
import { getCountryConfig } from "@donationwatch/data/queries/get-country-config";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";

import { DonationOriginBreakdownLoading } from "@/components/donations/donation-origin";
import { DonationOriginLead } from "@/components/donations/donation-origin-lead";
import {
  RouteDonationsAlert,
  RouteDonationsGate,
  RouteDonationsReady,
  YearsRouteDonationsProvider,
} from "@/components/donations/route-donations-context";
import {
  Article,
  ArticleSectionColumn,
  ArticleSectionOneColumns,
  ArticleSectionWrapper,
} from "@/components/layout/article";
import { generateAlternates, isCanonicalYearRange } from "@/utils/meta";
import { notFoundMetadata } from "@/utils/not-found-metadata";

import {
  YearsOriginBreakdown,
  YearsOriginSumText,
} from "./_components/years-origin-widgets";

export async function generateMetadata(
  props: PageProps<"/[locale]/[country]/[years]/origin/overview">,
): Promise<Metadata> {
  const params = await props.params;

  if (!isValidCountry(params.country)) return notFoundMetadata;

  const { country, years } = params;
  const countryConfig = await getCountryConfig(country);
  const deserializedYears = deserializeYears(years);

  return {
    alternates: generateAlternates(`${country}/${years}/origin/overview`),
    ...(!isCanonicalYearRange(deserializedYears, countryConfig)
      ? {
          robots: {
            index: false,
            follow: true,
          },
        }
      : {}),
  };
}

export default async function OverviewPage(
  props: PageProps<"/[locale]/[country]/[years]/origin/overview">,
) {
  const params = await props.params;

  if (!isValidLocale(params.locale)) return notFound();
  if (!isValidCountry(params.country)) return notFound();
  setRequestLocale(params.locale);

  const years = deserializeYears(params.years);
  const [t, tCountries, countryConfig] = await Promise.all([
    getTranslations({ locale: params.locale }),
    getTranslations({ locale: params.locale, namespace: "countries" }),
    getCountryConfig(params.country),
  ]);
  const breakdownSubtitle = t("origin.country.subtitle", {
    country: getCountryName(countryConfig, tCountries),
    years: formatYearsRange(years),
  });

  return (
    <Article>
      <YearsRouteDonationsProvider years={years}>
        <ArticleSectionWrapper id={"sec-origin"}>
          <ArticleSectionOneColumns>
            <ArticleSectionColumn>
              <DonationOriginLead
                locale={params.locale}
                countryConfig={countryConfig}
                as={"h1"}
              >
                <RouteDonationsGate
                  fallback={<RouteDonationsAlert className="mb-6" />}
                >
                  <RouteDonationsReady fallback={null}>
                    <YearsOriginSumText />
                  </RouteDonationsReady>
                </RouteDonationsGate>
              </DonationOriginLead>
            </ArticleSectionColumn>
          </ArticleSectionOneColumns>
        </ArticleSectionWrapper>
        <RouteDonationsGate fallback={null}>
          <RouteDonationsReady
            fallback={
              <DonationOriginBreakdownLoading
                subtitle={breakdownSubtitle}
                years={years}
              />
            }
          >
            <YearsOriginBreakdown />
          </RouteDonationsReady>
        </RouteDonationsGate>
      </YearsRouteDonationsProvider>
    </Article>
  );
}
