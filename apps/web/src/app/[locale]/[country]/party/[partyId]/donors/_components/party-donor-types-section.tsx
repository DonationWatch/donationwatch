"use client";

import { PartyField } from "@donationwatch/core/types/party";
import { getCountryName } from "@donationwatch/core/utils/countries";

import { DonorTypesTreemap } from "@/components/charts/donor-types-treemap";
import { LoadingChartCard } from "@/components/charts/expandable-react-echart";
import { ArticleSection } from "@/components/layout/article";
import {
  PartyDonorTypeFindings,
  PartyDonorTypeIntro,
  summarizePartyDonorTypes,
} from "@/components/parties/part-donor-type-text";
import { usePartyDonations } from "@/components/parties/party-donations-context";
import { useRequiredCountryConfig } from "@/components/providers/country-provider";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";

const SECTION_ID = "sec-party-donor-types";

/** Breakdown of a party's donations by donor type. */
export const PartyDonorTypesSection = () => {
  const {
    state: { donations, isPending },
    meta: { party, ssrStats },
  } = usePartyDonations();
  const country = useRequiredCountryConfig();
  const t = useTranslations("party.donor_types");
  const tCountries = useTranslations("countries");

  const { entries, totalSum } = summarizePartyDonorTypes(
    party,
    donations,
    ssrStats?.donorTypes,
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
        <PartyDonorTypeIntro party={party} typeCount={entries.length} />
        {isPending ? (
          <LoadingChartCard
            height={600}
            title={treemapTitle}
            subtitle={treemapSubtitle}
            feature="treemap"
          />
        ) : (
          <DonorTypesTreemap
            parties={[party]}
            title={treemapTitle}
            subtitle={treemapSubtitle}
            donations={donations}
          />
        )}
        <PartyDonorTypeFindings entries={entries} totalSum={totalSum} />
      </div>
    </ArticleSection>
  );
};
