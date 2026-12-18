import type { CountryConfig } from "@donationwatch/core/types/country-config";
import type { Party } from "@donationwatch/core/types/party";
import type { ConstLocale } from "@donationwatch/core/utils/locales";
import type {
  BreadcrumbList,
  Dataset,
  Organization,
  Person,
  PoliticalParty,
  WebPage,
  WithContext,
} from "schema-dts";

import { PartyField } from "@donationwatch/core/types/party";
import {
  BASE_URL,
  BSKY_URL,
  GITHUB_ORG,
  SITE_NAME,
  TWITTER_URL,
} from "@donationwatch/core/utils/config";
import {
  getLongName,
  getPartyAlternateNames,
  getPrimaryPartySubPage,
} from "@donationwatch/core/utils/party";

import { partyPath } from "@/utils/entity-routes";

export const JsonLdScript = ({ data }: { data: unknown }) => (
  <script
    type="application/ld+json"
    dangerouslySetInnerHTML={{
      __html: JSON.stringify(data).replace(/</g, "\\u003c"),
    }}
  />
);

export const DatasetSchema = ({
  name,
  description,
  url,
  temporalCoverage,
  spatialCoverage,
  sourceUrl,
  license,
  dateModified,
}: {
  name: string;
  description: string;
  url: string;
  temporalCoverage: string;
  spatialCoverage: string;
  sourceUrl: string;
  license: string;
  dateModified?: string;
}) => {
  const jsonLd: WithContext<Dataset> = {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name,
    description,
    url,
    license,
    creator: {
      "@type": "Organization",
      name: SITE_NAME,
      url: BASE_URL,
    },
    temporalCoverage,
    spatialCoverage,
    isBasedOn: sourceUrl,
    ...(dateModified ? { dateModified } : {}),
  };

  return <JsonLdScript data={jsonLd} />;
};

export const OrganizationSchema = () => {
  const jsonLd: WithContext<Organization> = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: SITE_NAME,
    logo: "https://donation.watch/apple-icon.png",
    url: BASE_URL,
    sameAs: [BSKY_URL, TWITTER_URL, GITHUB_ORG],
  };

  return <JsonLdScript data={jsonLd} />;
};

export const LastModifiedSchema = ({
  dateModified,
}: {
  dateModified: string;
}) => {
  const jsonLd: WithContext<WebPage> = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    dateModified,
  };

  return <JsonLdScript data={jsonLd} />;
};

export const DonorSchema = ({
  name,
  url,
  isPerson,
  sameAs,
  identifier,
}: {
  name: string;
  url: string;
  isPerson: boolean;
  sameAs?: string[];
  // stable `dnr_` id
  identifier: string;
}) => {
  const jsonLd: WithContext<Person | Organization> = isPerson
    ? {
        "@context": "https://schema.org",
        "@type": "Person",
        name,
        url,
        identifier,
        ...(sameAs && sameAs.length > 0 ? { sameAs } : {}),
      }
    : {
        "@context": "https://schema.org",
        "@type": "Organization",
        name,
        url,
        identifier,
        ...(sameAs && sameAs.length > 0 ? { sameAs } : {}),
      };

  return <JsonLdScript data={jsonLd} />;
};

export const PartySchema = ({
  name,
  alternateName,
  url,
  sameAs,
}: {
  name: string;
  alternateName?: string[];
  url: string;
  sameAs?: string[];
}) => {
  const jsonLd: WithContext<PoliticalParty> = {
    "@context": "https://schema.org",
    "@type": "PoliticalParty",
    name,
    url,
    ...(alternateName && alternateName.length > 0 ? { alternateName } : {}),
    ...(sameAs && sameAs.length > 0 ? { sameAs } : {}),
  };

  return <JsonLdScript data={jsonLd} />;
};

export const BreadcrumbSchema = ({
  items,
}: {
  items: { name: string; url?: string }[];
}) => {
  const jsonLd: WithContext<BreadcrumbList> = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      ...(item.url ? { item: item.url } : {}),
    })),
  };

  return <JsonLdScript data={jsonLd} />;
};

export const PartyStructuredData = ({
  party,
  countryConfig,
  locale,
  countryName,
}: {
  party: Party;
  countryConfig: Pick<CountryConfig, "id" | "features" | "wikiCountry">;
  locale: ConstLocale;
  countryName: string;
}) => {
  const partyLongName = getLongName(party);
  const primarySubPage = getPrimaryPartySubPage(countryConfig);
  const partyCanonicalUrl = `${BASE_URL}${partyPath(locale, countryConfig.id, party[PartyField.Id], primarySubPage)}`;
  const alternateNames = getPartyAlternateNames(party);
  const wikiPageId = party[PartyField.Wiki];
  const sameAs = wikiPageId
    ? [
        `https://${countryConfig.wikiCountry}.wikipedia.org/wiki/Special:Redirect/page/${wikiPageId}`,
      ]
    : undefined;

  return (
    <>
      <PartySchema
        name={partyLongName}
        alternateName={alternateNames}
        url={partyCanonicalUrl}
        sameAs={sameAs}
      />
      <BreadcrumbSchema
        items={[
          { name: SITE_NAME, url: `${BASE_URL}/${locale}` },
          {
            name: countryName,
            url: `${BASE_URL}/${locale}/${countryConfig.id}`,
          },
          { name: partyLongName, url: partyCanonicalUrl },
        ]}
      />
    </>
  );
};
