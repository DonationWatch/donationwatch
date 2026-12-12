import type { ReceiverId } from "@donationwatch/core/types/donation";
import type { Metadata } from "next";

import { DonationField } from "@donationwatch/core/types/donation";
import { DonorType } from "@donationwatch/core/types/donor";
import { PartyField } from "@donationwatch/core/types/party";
import { BASE_URL, THUMBNAIL_PREFIX } from "@donationwatch/core/utils/config";
import { getCountryName } from "@donationwatch/core/utils/countries";
import { getDonationDonorName } from "@donationwatch/core/utils/donor";
import { Features, hasFeature } from "@donationwatch/core/utils/features";
import {
  formatCompactCountryCurrency,
  formatNumber,
} from "@donationwatch/core/utils/formatter";
import { pickPartyYearSums } from "@donationwatch/core/utils/party-weight";
import {
  isValidCountry,
  isValidLocale,
  isValidMetadataLocale,
} from "@donationwatch/core/utils/validate";
import { getParty } from "@donationwatch/data/config/parties";
import { getBiggestDonors } from "@donationwatch/data/loader/biggest-donors";
import { getPartyYearStatsByYear } from "@donationwatch/data/loader/party-year-stats";
import { getWikiArticle } from "@donationwatch/data/loader/wiki";
import { getCountryConfig } from "@donationwatch/data/queries/get-country-config";
import {
  getDonationsByDonorId,
  getDonorMeta,
} from "@donationwatch/data/queries/server-loaders";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { cache } from "react";

import { CountryScopedIntl } from "@/components/i18n/scoped-intl";
import { PageWithToc } from "@/components/layout/article";
import { DonorSchema } from "@/components/schema";
import { WikiQuote } from "@/components/wiki-quote";
import { donorPath } from "@/utils/entity-routes";
import { baseOpenGraph, baseTwitter, generateAlternates } from "@/utils/meta";
import { notFoundMetadata } from "@/utils/not-found-metadata";

import { DonorClientPage } from "./donor-client-page";
import { DonorPageHead } from "./donor-page-head";
import { canonicalDonorIdOrRedirect } from "./resolve-donor-id";

// `generateMetadata` and the page both need the donor's donations and meta.
// The loaders read through the Cloudflare `ASSETS` binding, not the global
// `fetch`, so Next does not deduplicate them; `cache` loads and parses each
// file once per render.
const loadDonorDonations = cache(getDonationsByDonorId);
const loadDonorMeta = cache(getDonorMeta);

// Canonical `dnr_` pages render the same for every visitor. No donor is
// prerendered (empty params), but `revalidate = false` makes Next render each
// one on demand as a static page with `s-maxage=31536000` instead of
// `private, no-store`, so the Cloudflare Workers Cache can serve it. That
// cache resets on every deploy.
export const dynamicParams = true;
export const revalidate = false;

export async function generateStaticParams() {
  return [];
}

export async function generateMetadata(
  props: PageProps<"/[locale]/[country]/donor/[donorId]">,
): Promise<Metadata> {
  const params = await props.params;

  if (!isValidMetadataLocale(params.locale)) return notFoundMetadata;
  if (!isValidCountry(params.country)) return notFoundMetadata;
  setRequestLocale(params.locale);

  const { locale, country } = params;
  const donorId = await canonicalDonorIdOrRedirect({
    locale,
    country,
    donorId: params.donorId,
  });

  const [
    tCountries,
    tPageTitle,
    countryConfig,
    donations,
    biggestDonors,
    donorMeta,
    tCommon,
  ] = await Promise.all([
    getTranslations({ locale: params.locale, namespace: "countries" }),
    getTranslations({ locale: params.locale, namespace: "page_title" }),
    getCountryConfig(country),
    loadDonorDonations(country, donorId),
    getBiggestDonors(country),
    loadDonorMeta(country, donorId),
    getTranslations({ locale: params.locale, namespace: "common" }),
  ]);

  if (!donations?.length) {
    return notFoundMetadata;
  }

  const donorType = donations[0][DonationField.DonorType];
  const donorName = getDonationDonorName(donations[0], tCommon);

  let count = 0;
  let sum = 0;
  const partySums: Record<string, number> = {};

  for (const donation of donations) {
    count++;
    sum += donation[DonationField.Amount];
    const receiver = donation[DonationField.Receiver];
    partySums[receiver] =
      (partySums[receiver] ?? 0) + donation[DonationField.Amount];
  }

  const sortedPartyEntries = (
    Object.entries(partySums) as [ReceiverId, number][]
  ).toSorted(([, a], [, b]) => b - a);
  const topRecipientsText = sortedPartyEntries
    .slice(0, 3)
    .map(([partyId, partySum]) => {
      const party = getParty(countryConfig.id, partyId);
      const shortName = party ? party[PartyField.Short] : partyId;
      return `${shortName} (${formatCompactCountryCurrency(locale, partySum, countryConfig)})`;
    })
    .join(", ");

  const formattedSum = formatCompactCountryCurrency(locale, sum, countryConfig);
  const countryName = getCountryName(countryConfig, tCountries);

  const baseDescription = tPageTitle("donor.description", {
    country: countryName,
    donor: donorName,
    count,
    formattedCount: formatNumber(locale, count),
    sum: formattedSum,
    minYear: countryConfig.minYear,
    parties: sortedPartyEntries.length,
    formattedParties: formatNumber(locale, sortedPartyEntries.length),
  });

  const description = topRecipientsText
    ? `${baseDescription} ${tCommon("donated_to", { recipient: topRecipientsText })}.`
    : baseDescription;

  const isBiggestDonor = biggestDonors.some((donor) => donor.id === donorId);
  const hasWiki = Boolean(donorMeta.wiki);
  const imageUrl = `${THUMBNAIL_PREFIX}/${locale}/${country}/donors/${donorId}.png`;

  const metadata: Metadata = {
    title: tPageTitle("donor.overview", {
      donor: donorName,
      sum: formattedSum,
      country: countryName,
    }),
    description,
    alternates: generateAlternates(`${country}/donor/${donorId}`),
  };

  if (
    (isBiggestDonor || hasWiki) &&
    // only add images if the country has no donors
    hasFeature(countryConfig, Features.Donors)
  ) {
    // add rich metadata for biggest donors and donors with wiki as these have pregenerated images
    metadata.openGraph = baseOpenGraph({
      locale,
      images: [{ url: imageUrl, width: 800, height: 418 }],
    });
    metadata.twitter = baseTwitter({
      card: "summary_large_image",
      images: [imageUrl],
    });
  }

  if (!isBiggestDonor && !hasWiki) {
    // donors that aren't part of the biggest donors and don't have a wiki page aren't indexed individually
    metadata.robots = {
      index: false,
    };
  }

  if (donorType === DonorType.AnonymizedDonor) {
    // anonymized donors are never indexed
    metadata.robots = {
      index: false,
    };
  }

  return metadata;
}

export default async function DonorPageLayout(
  props: PageProps<"/[locale]/[country]/donor/[donorId]">,
) {
  const params = await props.params;

  if (!isValidLocale(params.locale)) return notFound();
  if (!isValidCountry(params.country)) return notFound();
  setRequestLocale(params.locale);

  const donorId = await canonicalDonorIdOrRedirect({
    locale: params.locale,
    country: params.country,
    donorId: params.donorId,
  });

  const [donations, donorMeta, countryConfig, tCommon] = await Promise.all([
    loadDonorDonations(params.country, donorId),
    loadDonorMeta(params.country, donorId),
    getCountryConfig(params.country),
    getTranslations({ locale: params.locale, namespace: "common" }),
  ]);

  if (!donations?.length) {
    return notFound();
  }

  const partyYearSums = pickPartyYearSums(
    donations,
    await getPartyYearStatsByYear(params.country),
  );

  const wikiExtract = donorMeta.wiki
    ? await getWikiArticle(params.country, donorMeta.wiki)
    : undefined;

  const donorType = donations[0][DonationField.DonorType];
  const donorName = getDonationDonorName(donations[0], tCommon);
  const isPerson = donorType === DonorType.Individual;
  const canonicalUrl = `${BASE_URL}${donorPath(params.locale, params.country, donorId)}`;
  const sameAs = donorMeta.wiki
    ? [`https://en.wikipedia.org/wiki/Special:Redirect/page/${donorMeta.wiki}`]
    : undefined;

  return (
    <CountryScopedIntl
      locale={params.locale}
      namespaces={[
        "donor",
        "biggest_donations",
        "chart",
        "years",
        "changes",
        "state",
        "related",
        "interests",
        "party",
      ]}
    >
      {donorType !== DonorType.AnonymizedDonor && (
        <DonorSchema
          name={donorName}
          url={canonicalUrl}
          isPerson={isPerson}
          sameAs={sameAs}
          identifier={donorId}
        />
      )}
      <PageWithToc tocTitle={donorName}>
        <DonorPageHead
          donorId={donorId}
          country={params.country}
          donorMeta={donorMeta}
          initialDonations={donations}
        >
          {donorMeta.wiki && wikiExtract && (
            <section aria-label={tCommon("summary")} className="pt-4">
              <WikiQuote
                pageId={donorMeta.wiki}
                wikiCountry={countryConfig.wikiCountry}
                extract={wikiExtract}
              />
            </section>
          )}
        </DonorPageHead>
        <DonorClientPage
          donorId={donorId}
          initialDonations={donations}
          partyYearSums={partyYearSums}
        />
      </PageWithToc>
    </CountryScopedIntl>
  );
}
