import type { ReceiverId } from "@donationwatch/core/types/donation";
import type { Metadata } from "next";

import { DonationField } from "@donationwatch/core/types/donation";
import { DonorType } from "@donationwatch/core/types/donor";
import { PartyField } from "@donationwatch/core/types/party";
import { BASE_URL, THUMBNAIL_PREFIX } from "@donationwatch/core/utils/config";
import { getCountryName } from "@donationwatch/core/utils/countries";
import { getDonationDonorName } from "@donationwatch/core/utils/donor";
import { Features, hasFeature } from "@donationwatch/core/utils/features";
import { formatCompactCountryCurrency } from "@donationwatch/core/utils/formatter";
import {
  isValidCountry,
  isValidLocale,
  isValidMetadataLocale,
} from "@donationwatch/core/utils/validate";
import { getParty } from "@donationwatch/data/config/parties";
import { getBiggestDonors } from "@donationwatch/data/loader/biggest-donors";
import { getWikiArticle } from "@donationwatch/data/loader/wiki";
import { getCountryConfig } from "@donationwatch/data/queries/get-country-config";
import {
  getDonationsByDonorId,
  getDonorMeta,
} from "@donationwatch/data/queries/server-loaders";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";

import { ScopedClientIntlProvider } from "@/components/i18n/scoped-provider";
import { PageWithToc } from "@/components/layout/article";
import { DonorSchema } from "@/components/schema";
import { WikiQuote } from "@/components/wiki-quote";
import { donorPath } from "@/utils/entity-routes";
import { getMessagesForLocale } from "@/utils/i18n-loader";
import { pick } from "@/utils/i18n-pick";
import { baseOpenGraph, baseTwitter, generateAlternates } from "@/utils/meta";
import { notFoundMetadata } from "@/utils/not-found-metadata";

import { DonorClientPage } from "./donor-client-page";
import { DonorPageHead } from "./donor-page-head";
import { canonicalDonorIdOrRedirect } from "./resolve-donor-id";

export async function generateMetadata(
  props: PageProps<"/[locale]/[country]/donor/[donorId]">,
): Promise<Metadata> {
  const params = await props.params;

  if (!isValidMetadataLocale(params.locale)) return notFoundMetadata;
  if (!isValidCountry(params.country)) return notFoundMetadata;
  setRequestLocale(params.locale);

  const { locale, country } = params;
  const donorId = await canonicalDonorIdOrRedirect(
    { locale, country, donorId: params.donorId },
    await props.searchParams,
  );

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
    getDonationsByDonorId(country, donorId),
    getBiggestDonors(country),
    getDonorMeta(country, donorId),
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
    sum: formattedSum,
    minYear: countryConfig.minYear,
    parties: sortedPartyEntries.length,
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

  const donorId = await canonicalDonorIdOrRedirect(
    {
      locale: params.locale,
      country: params.country,
      donorId: params.donorId,
    },
    await props.searchParams,
  );

  const [donations, donorMeta, countryConfig, messages, tCommon] =
    await Promise.all([
      getDonationsByDonorId(params.country, donorId),
      getDonorMeta(params.country, donorId),
      getCountryConfig(params.country),
      getMessagesForLocale(params.locale),
      getTranslations({ locale: params.locale, namespace: "common" }),
    ]);

  if (!donations?.length) {
    return notFound();
  }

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

  const pageMessages = pick(messages, [
    "donor",
    "biggest_donations",
    "countries",
    "data",
    "chart",
    "sort",
    "common",
    "search",
    "donor_type",
    "years",
    "donation_type",
    "changes",
    "state",
    "related",
    "interests",
    "party",
  ]);

  return (
    <ScopedClientIntlProvider messages={pageMessages}>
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
        <DonorClientPage donorId={donorId} initialDonations={donations} />
      </PageWithToc>
    </ScopedClientIntlProvider>
  );
}
