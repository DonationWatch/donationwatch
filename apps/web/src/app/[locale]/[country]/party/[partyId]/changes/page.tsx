import type { Metadata } from "next";

import { PartyField } from "@donationwatch/core/types/party";
import { getCountryName } from "@donationwatch/core/utils/countries";
import { getPartyFullAndShortName } from "@donationwatch/core/utils/party";
import { getParty } from "@donationwatch/data/config/parties";
import { getCountryConfig } from "@donationwatch/data/queries/get-country-config";
import {
  isValidCountry,
  isValidLocale,
  isValidParty,
} from "@donationwatch/data/queries/validate";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";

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
  ArticleSectionTitle,
  ArticleSectionWrapper,
} from "@/components/layout/article";
import Loading from "@/components/loading/loading";
import { notFoundMetadata } from "@/utils/not-found-metadata";

import { PartyChangesTable } from "./_components/party-changes-table";

export async function generateMetadata(
  props: PageProps<"/[locale]/[country]/party/[partyId]/changes">,
): Promise<Metadata> {
  const params = await props.params;

  if (!isValidLocale(params.locale)) return notFoundMetadata;
  if (!isValidCountry(params.country)) return notFoundMetadata;
  setRequestLocale(params.locale);

  const { country, partyId } = params;

  const [tCountries, tPageTitle, countryConfig] = await Promise.all([
    getTranslations({ locale: params.locale, namespace: "countries" }),
    getTranslations({ locale: params.locale, namespace: "page_title" }),
    getCountryConfig(country),
  ]);

  if (!isValidParty(partyId, countryConfig)) return notFoundMetadata;
  const party = getParty(countryConfig.id, partyId);
  const partyDisplayName = getPartyFullAndShortName(party);

  const countryName = getCountryName(countryConfig, tCountries);

  return {
    title: tPageTitle("party.changes", {
      party: partyDisplayName,
      country: countryName,
    }),
    description: tPageTitle("party.changes_description", {
      party: partyDisplayName,
      country: countryName,
    }),
    robots: {
      index: false,
      follow: true,
    },
  };
}

export default async function ChangesPage(
  props: PageProps<"/[locale]/[country]/party/[partyId]/changes">,
) {
  const params = await props.params;

  if (!isValidLocale(params.locale)) return notFound();
  if (!isValidCountry(params.country)) return notFound();
  setRequestLocale(params.locale);

  const { country, partyId } = params;

  const [t, countryConfig] = await Promise.all([
    getTranslations({ locale: params.locale }),
    getCountryConfig(country),
  ]);

  if (!isValidParty(partyId, countryConfig)) return notFound();

  const party = getParty(countryConfig.id, partyId);

  const title = t("party.changes.detail.title", {
    party: party[PartyField.Short],
  });
  const tocTitle = t("party.changes.detail.toc_title");
  const summary = t("party.changes.detail.summary", {
    party: party[PartyField.Short],
  });

  const lead = (
    <>
      <ArticleSectionTitle
        id={"sec-party-changes"}
        title={title}
        tocTitle={tocTitle}
      />
      <p className="mb-6">{summary}</p>
    </>
  );

  return (
    <Article>
      <PartyRouteDonationsProvider party={party}>
        <ArticleSectionWrapper id={"sec-party-changes"}>
          <ArticleSectionOneColumns>
            <ArticleSectionColumn>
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
                  <PartyChangesTable
                    party={party}
                    title={title}
                    tocTitle={tocTitle}
                    description={summary}
                  />
                </RouteDonationsReady>
              </RouteDonationsGate>
            </ArticleSectionColumn>
          </ArticleSectionOneColumns>
        </ArticleSectionWrapper>
      </PartyRouteDonationsProvider>
    </Article>
  );
}
