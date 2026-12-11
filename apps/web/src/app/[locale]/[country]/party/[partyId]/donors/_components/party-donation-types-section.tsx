"use client";

import { PartyField } from "@donationwatch/core/types/party";
import { getCountryName } from "@donationwatch/core/utils/countries";

import {
  DonationTypesTreemap,
  DonationTypesTreemapLoading,
} from "@/components/charts/donation-types-treemap";
import { RouteDonationsReady } from "@/components/donations/route-donations-context";
import { ArticleSection } from "@/components/layout/article";
import {
  PartyDonationTypeFindings,
  PartyDonationTypeIntro,
  summarizePartyDonationTypes,
} from "@/components/parties/party-donation-type-text";
import { usePartyDonations } from "@/components/parties/party-donations-context";
import { useRequiredCountryConfig } from "@/components/providers/country-provider";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";

const SECTION_ID = "sec-party-donation-types";

/** Breakdown of a party's donations by donation type. */
export const PartyDonationTypesSection = () => {
  const {
    state: { donations },
    meta: { party, ssrStats },
  } = usePartyDonations();
  const country = useRequiredCountryConfig();
  const t = useTranslations("party.donation_types");
  const tCountries = useTranslations("countries");

  const { entries, totalSum } = summarizePartyDonationTypes(
    party,
    donations,
    ssrStats?.donationTypes,
  );

  const partyName = party[PartyField.Short];
  const treemapTitle = t("treemap.title", { party: partyName });
  const treemapSubtitle = t("treemap.description", {
    party: partyName,
    country: getCountryName(country, tCountries),
  });

  return (
    <ArticleSection id={SECTION_ID} title={t("title")}>
      <div className="mb-8 flex min-w-0 flex-col gap-6">
        <PartyDonationTypeIntro
          party={party}
          entries={entries}
          totalSum={totalSum}
        />
        <RouteDonationsReady
          fallback={
            <DonationTypesTreemapLoading
              title={treemapTitle}
              subtitle={treemapSubtitle}
            />
          }
        >
          <DonationTypesTreemap
            parties={[party]}
            title={treemapTitle}
            subtitle={treemapSubtitle}
            donations={donations}
          />
        </RouteDonationsReady>
        <PartyDonationTypeFindings entries={entries} totalSum={totalSum} />
      </div>
    </ArticleSection>
  );
};
