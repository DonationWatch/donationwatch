"use client";

import { PartyField } from "@donationwatch/core/types/party";
import { getCountryName } from "@donationwatch/core/utils/countries";
import { Features, hasFeature } from "@donationwatch/core/utils/features";

import { RouteDonationsReady } from "@/components/donations/route-donations-context";
import { DonorOverviewList } from "@/components/donors/donor-overview-list";
import { ArticleSection } from "@/components/layout/article";
import Loading from "@/components/loading/loading";
import { usePartyDonations } from "@/components/parties/party-donations-context";
import { useRequiredCountryConfig } from "@/components/providers/country-provider";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";

const SECTION_ID = "sec-donor-list";

/** Searchable list of all donors to a party, or of its yearly totals when the data names no donors. */
export const PartyDonorListSection = () => {
  const {
    state: { donations },
    meta: { party },
  } = usePartyDonations();
  const country = useRequiredCountryConfig();
  const t = useTranslations("party.donor_list");
  const tCountries = useTranslations("countries");

  const partyName = party[PartyField.Short];
  const hasNamedDonors = hasFeature(country, Features.Donors);

  return (
    <ArticleSection
      id={SECTION_ID}
      title={t(hasNamedDonors ? "title" : "title_total", { party: partyName })}
      tocTitle={t(hasNamedDonors ? "toc_title" : "toc_title_total")}
    >
      <div className="mb-8 flex min-w-0 flex-col gap-6">
        <p>
          {hasNamedDonors
            ? t("p0", {
                party: partyName,
                country: getCountryName(country, tCountries),
              })
            : t("p0_total", { party: partyName })}
        </p>
        <RouteDonationsReady fallback={<Loading heightClass="h-[400px]" />}>
          <DonorOverviewList
            countryConfig={country}
            party={party}
            donations={donations}
          />
        </RouteDonationsReady>
      </div>
    </ArticleSection>
  );
};
