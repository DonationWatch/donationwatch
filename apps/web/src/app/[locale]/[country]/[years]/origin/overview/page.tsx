import type { Metadata } from "next";

import { deserializeYears } from "@donationwatch/core/utils/serializers";
import {
  isValidCountry,
  isValidLocale,
} from "@donationwatch/core/utils/validate";
import { getCountryPeriodDonorStats } from "@donationwatch/data/loader/period-donor-stats";
import { getCountryConfig } from "@donationwatch/data/queries/get-country-config";
import { getPeriodDonorStats } from "@donationwatch/data/queries/get-period-donor-stats";
import { setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";

import { DonationOriginSumText } from "@/components/donations/donation-origin";
import { DonationOriginLead } from "@/components/donations/donation-origin-lead";
import { OriginStatsProvider } from "@/components/donations/origin-stats-context";
import {
  RouteDonationsAlert,
  RouteDonationsGate,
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

import { YearsOriginBreakdown } from "./_components/years-origin-widgets";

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
  const countryConfig = await getCountryConfig(params.country);
  // Only single years and legislative periods have precomputed stats
  const originStats = getPeriodDonorStats(
    await getCountryPeriodDonorStats(params.country),
    years,
  )?.origin;

  return (
    <Article>
      <YearsRouteDonationsProvider years={years}>
        <OriginStatsProvider ssrStats={originStats}>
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
                    <DonationOriginSumText />
                  </RouteDonationsGate>
                </DonationOriginLead>
              </ArticleSectionColumn>
            </ArticleSectionOneColumns>
          </ArticleSectionWrapper>
          <RouteDonationsGate fallback={null}>
            <YearsOriginBreakdown />
          </RouteDonationsGate>
        </OriginStatsProvider>
      </YearsRouteDonationsProvider>
    </Article>
  );
}
