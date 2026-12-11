"use client";

import type { ReactNode } from "react";

import { PartyField } from "@donationwatch/core/types/party";
import { getCountryName } from "@donationwatch/core/utils/countries";
import { computePartyDonorStats } from "@donationwatch/data/queries/get-party-donor-stats";

import { DonationYearsTreemap } from "@/components/charts/donation-years-treemap";
import { LoadingChartCard } from "@/components/charts/expandable-react-echart";
import { ArticleSection } from "@/components/layout/article";
import { usePartyDonations } from "@/components/parties/party-donations-context";
import {
  PartyDonorPageFindings,
  PartyDonorPageIntro,
} from "@/components/parties/party-donor-page-text";
import { useRequiredCountryConfig } from "@/components/providers/country-provider";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";

const SECTION_ID = "sec-party-donors";

/** Overview treemap and Q&A findings of a party's donors. */
export const PartyDonorsOverviewSection = () => {
  const {
    state: { donations, isPending },
    meta: { party, ssrStats },
  } = usePartyDonations();
  const country = useRequiredCountryConfig();
  const t = useTranslations("party.donors");
  const tCountries = useTranslations("countries");

  const stats =
    donations.length > 0
      ? computePartyDonorStats(party[PartyField.Id], donations)
      : ssrStats;

  if (!stats) return null;

  const partyName = party[PartyField.Short];
  const title = t("title", { party: partyName });
  const subtitle = t("subtitle", {
    party: partyName,
    country: getCountryName(country, tCountries),
  });

  return (
    <ArticleSection id={SECTION_ID} title={title}>
      <div className="mb-8 flex min-w-0 flex-col gap-6">
        <PartyDonorPageIntro stats={stats} />
        {isPending ? (
          <LoadingChartCard
            height={600}
            title={title}
            subtitle={subtitle}
            feature="treemap"
          />
        ) : (
          <DonationYearsTreemap
            parties={[party]}
            tooSmallAreaColor={party[PartyField.Color]}
            title={title}
            subtitle={subtitle}
            donations={donations}
          />
        )}
        <PartyDonorPageFindings stats={stats} />
      </div>
    </ArticleSection>
  );
};

/**
 * The overview when there is no filtered content to show (the filters match
 * nothing, or loading the donations failed): keeps the section title and the
 * unfiltered server-rendered intro, with `children` (the empty state or the
 * error) in place of the filtered content.
 */
export const PartyDonorsOverviewFallbackSection = ({
  children,
}: {
  children: ReactNode;
}) => {
  const {
    meta: { party, ssrStats },
  } = usePartyDonations();
  const t = useTranslations("party.donors");

  return (
    <ArticleSection
      id={SECTION_ID}
      title={t("title", { party: party[PartyField.Short] })}
    >
      <div className="mb-8 flex min-w-0 flex-col gap-6">
        {ssrStats ? <PartyDonorPageIntro stats={ssrStats} /> : null}
        {children}
      </div>
    </ArticleSection>
  );
};
