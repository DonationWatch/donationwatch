import type { Metadata } from "next";

import { PartyField } from "@donationwatch/core/types/party";
import { PartyStatField } from "@donationwatch/core/types/party-stats";
import { getCountryName } from "@donationwatch/core/utils/countries";
import { getDonorName } from "@donationwatch/core/utils/donor";
import { Features, hasFeature } from "@donationwatch/core/utils/features";
import {
  formatCompactCountryCurrency,
  formatNumber,
} from "@donationwatch/core/utils/formatter";
import { getPartyFullAndShortName } from "@donationwatch/core/utils/party";
import { getParty } from "@donationwatch/data/config/parties";
import { getPartyDonorStats } from "@donationwatch/data/loader/party-donor-stats";
import { getPartyYearStatsByYear } from "@donationwatch/data/loader/party-year-stats";
import { getCountryDonorInterests } from "@donationwatch/data/queries/categorized-donors";
import { getCountryConfig } from "@donationwatch/data/queries/get-country-config";
import { isLatestYearInProgress } from "@donationwatch/data/queries/get-party-donor-stats";
import {
  isValidCountry,
  isValidLocale,
  isValidMetadataLocale,
  isValidParty,
} from "@donationwatch/data/queries/validate";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";

import { Article } from "@/components/layout/article";
import { PartyStructuredData } from "@/components/schema";
import { generateAlternates } from "@/utils/meta";
import { notFoundMetadata } from "@/utils/not-found-metadata";

import { PartyDonorsClientPage } from "./_components/party-donors-client-page";

export async function generateMetadata(
  props: PageProps<"/[locale]/[country]/party/[partyId]/donors">,
): Promise<Metadata> {
  const params = await props.params;

  if (!isValidMetadataLocale(params.locale)) return notFoundMetadata;
  if (!isValidCountry(params.country)) return notFoundMetadata;
  setRequestLocale(params.locale);

  const { locale, country, partyId } = params;

  const [
    tCommon,
    tCountries,
    tPageTitle,
    countryConfig,
    partySums,
    partyDonorStats,
  ] = await Promise.all([
    getTranslations({ locale, namespace: "common" }),
    getTranslations({ locale, namespace: "countries" }),
    getTranslations({ locale, namespace: "page_title" }),
    getCountryConfig(country),
    getPartyYearStatsByYear(country),
    getPartyDonorStats(country),
  ]);

  if (!isValidParty(partyId, countryConfig)) return notFoundMetadata;

  const party = getParty(countryConfig.id, partyId);
  const partyDisplayName = getPartyFullAndShortName(party);

  let sum = 0;
  let count = 0;

  for (const partySum of Object.values(partySums)) {
    for (const [party, yearSum] of Object.entries(partySum)) {
      if (party !== partyId) continue;

      sum += yearSum[PartyStatField.Sum];
      count += yearSum[PartyStatField.Count];
    }
  }

  const formattedSum = formatCompactCountryCurrency(locale, sum, countryConfig);
  const firstYear = party[PartyField.Years]?.[0] ?? countryConfig.minYear;
  const countryName = getCountryName(countryConfig, tCountries);

  const latestYear = partyDonorStats[partyId]?.latestYear;
  const showLatestYear =
    latestYear !== undefined && latestYear.year !== String(firstYear);

  let baseDescription: string;
  let descriptionDonors: { name: string; sum: number }[];
  let formatTopDonorsSentence: (donors: string) => string;

  if (showLatestYear) {
    baseDescription = tPageTitle("party.description_latest", {
      partial: String(isLatestYearInProgress(latestYear)),
      party: partyDisplayName,
      country: countryName,
      year: latestYear.year,
      yearSum: formatCompactCountryCurrency(
        locale,
        latestYear.sum,
        countryConfig,
      ),
      sum: formattedSum,
      firstYear,
    });
    descriptionDonors = latestYear.topDonors;
    formatTopDonorsSentence = (donors) =>
      tPageTitle("party.top_donors_year", { year: latestYear.year, donors });
  } else {
    baseDescription = tPageTitle("party.description", {
      year: firstYear,
      party: partyDisplayName,
      count: formatNumber(locale, count),
      minimumAmount: formatCompactCountryCurrency(
        locale,
        countryConfig.minPublicDonationAmount,
        countryConfig,
      ),
      sum: formattedSum,
      country: countryName,
    });
    descriptionDonors = partyDonorStats[partyId]?.topDonors ?? [];
    formatTopDonorsSentence = (donors) =>
      tPageTitle("party.top_donors", { donors });
  }

  const isIndexed = hasFeature(countryConfig, Features.Donors);
  const formattedTopDonors = isIndexed
    ? descriptionDonors
        .slice(0, 3)
        .map(
          (d) =>
            `${getDonorName(d.name, tCommon)} (${formatCompactCountryCurrency(locale, d.sum, countryConfig)})`,
        )
    : [];

  let topDonorsSentence = "";
  for (let i = formattedTopDonors.length; i >= 1; i--) {
    const candidate = formatTopDonorsSentence(
      formattedTopDonors.slice(0, i).join(", "),
    );
    if (`${baseDescription} ${candidate}`.length <= 160 || i === 1) {
      topDonorsSentence = ` ${candidate}`;
      break;
    }
  }

  const description = `${baseDescription}${topDonorsSentence}`;

  return {
    title: tPageTitle("party.donors", {
      party: partyDisplayName,
      sum: formattedSum,
      country: countryName,
    }),
    description,
    ...(isIndexed
      ? {
          alternates: generateAlternates(`${country}/party/${partyId}/donors`),
        }
      : {
          robots: {
            index: false,
            follow: true,
          },
        }),
  };
}

export default async function DonorPage(
  props: PageProps<"/[locale]/[country]/party/[partyId]/donors">,
) {
  const params = await props.params;

  if (!isValidLocale(params.locale)) return notFound();
  if (!isValidCountry(params.country)) return notFound();
  setRequestLocale(params.locale);

  const { country, partyId } = params;

  const [t, tCountries, countryConfig, partyDonorStats] = await Promise.all([
    getTranslations({ locale: params.locale }),
    getTranslations({ locale: params.locale, namespace: "countries" }),
    getCountryConfig(country),
    getPartyDonorStats(country),
  ]);

  if (!isValidParty(partyId, countryConfig)) return notFound();
  const party = getParty(countryConfig.id, partyId);
  const ssrStats = partyDonorStats[partyId] ?? null;
  const donorInterests = hasFeature(countryConfig, Features.DonorInterests)
    ? await getCountryDonorInterests(countryConfig.id)
    : undefined;

  return (
    <>
      {hasFeature(countryConfig, Features.Donors) ? (
        <PartyStructuredData
          party={party}
          countryConfig={countryConfig}
          locale={params.locale}
          countryName={getCountryName(countryConfig, tCountries)}
        />
      ) : null}
      <Article>
        <PartyDonorsClientPage
          party={party}
          ssrStats={ssrStats}
          latestYearInProgress={
            ssrStats?.latestYear
              ? isLatestYearInProgress(ssrStats.latestYear)
              : false
          }
          donorInterests={donorInterests}
          treemapTitle={t("party.donors.title", {
            party: party[PartyField.Short],
          })}
          treemapSubtitle={t("party.donors.subtitle", {
            party: party[PartyField.Short],
            country: getCountryName(countryConfig, tCountries),
          })}
          donorTypesTitle={t("party.donor_types.title")}
          donorTypesTreemapTitle={t("party.donor_types.treemap.title", {
            party: party[PartyField.Short],
          })}
          donorTypesTreemapSubtitle={t(
            "party.donor_types.treemap.description",
            {
              party: party[PartyField.Short],
              country: getCountryName(countryConfig, tCountries),
            },
          )}
          donationTypesTitle={t("party.donation_types.title")}
          donationTypesTreemapTitle={t("party.donation_types.treemap.title", {
            party: party[PartyField.Short],
          })}
          donationTypesTreemapSubtitle={t(
            "party.donation_types.treemap.description",
            {
              party: party[PartyField.Short],
              country: getCountryName(countryConfig, tCountries),
            },
          )}
          listTitle={t("party.donor_list.title", {
            party: party[PartyField.Short],
          })}
          listTocTitle={t("party.donor_list.toc_title")}
          listP0={t("party.donor_list.p0", {
            party: party[PartyField.Short],
            country: getCountryName(countryConfig, tCountries),
          })}
        />
      </Article>
    </>
  );
}
