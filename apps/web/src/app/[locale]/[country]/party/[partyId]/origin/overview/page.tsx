import type { Metadata } from "next";

import { PartyField } from "@donationwatch/core/types/party";
import { getCountryName } from "@donationwatch/core/utils/countries";
import { getParty } from "@donationwatch/data/config/parties";
import { getCountryConfig } from "@donationwatch/data/queries/get-country-config";
import {
  isValidCountry,
  isValidLocale,
  isValidParty,
} from "@donationwatch/data/queries/validate";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";

import { DonationOriginBreakdownLoading } from "@/components/donations/donation-origin";
import { DonationOriginLead } from "@/components/donations/donation-origin-lead";
import {
  PartyRouteDonationsProvider,
  RouteDonationsAlert,
  RouteDonationsGate,
  RouteDonationsReady,
} from "@/components/donations/route-donations-context";
import {
  Article,
  ArticleSectionColumn,
  ArticleSectionOneColumns,
  ArticleSectionWrapper,
} from "@/components/layout/article";

import {
  PartyOriginBreakdown,
  PartyOriginSumText,
} from "./_components/party-origin-widgets";

export async function generateMetadata(): Promise<Metadata> {
  return {
    robots: {
      index: false,
      follow: true,
    },
  };
}

export default async function OverviewPage(
  props: PageProps<"/[locale]/[country]/party/[partyId]/origin/overview">,
) {
  const params = await props.params;

  const { country, partyId } = params;

  if (!isValidLocale(params.locale)) return notFound();
  if (!isValidCountry(country)) return notFound();
  setRequestLocale(params.locale);

  const [t, tCountries, countryConfig] = await Promise.all([
    getTranslations({ locale: params.locale }),
    getTranslations({ locale: params.locale, namespace: "countries" }),
    getCountryConfig(country),
  ]);

  if (!isValidParty(partyId, countryConfig)) return notFound();
  const party = getParty(countryConfig.id, partyId);

  if (!party) {
    return notFound();
  }

  const breakdownSubtitle = t("origin.party.subtitle", {
    party: party[PartyField.Short],
    country: getCountryName(countryConfig, tCountries),
  });

  return (
    <Article>
      <PartyRouteDonationsProvider party={party}>
        <ArticleSectionWrapper id={"sec-origin"}>
          <ArticleSectionOneColumns>
            <ArticleSectionColumn>
              <DonationOriginLead
                locale={params.locale}
                countryConfig={countryConfig}
                as={"h2"}
              >
                <RouteDonationsGate
                  fallback={<RouteDonationsAlert className="mb-6" />}
                >
                  <RouteDonationsReady fallback={null}>
                    <PartyOriginSumText party={party} />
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
                years={countryConfig.years}
              />
            }
          >
            <PartyOriginBreakdown party={party} subtitle={breakdownSubtitle} />
          </RouteDonationsReady>
        </RouteDonationsGate>
      </PartyRouteDonationsProvider>
    </Article>
  );
}
