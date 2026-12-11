"use client";

import type { DonorInterestMap } from "@donationwatch/core/types/interests";
import type { Party } from "@donationwatch/core/types/party";
import type { PartyDonorStats } from "@donationwatch/data/queries/get-party-donor-stats";

import { Features, hasFeature } from "@donationwatch/core/utils/features";
import { useMemo } from "react";

import type { InterestsScope } from "@/components/interests/interests-context";

import { FilterEmptyState } from "@/components/filter/filter-empty-state";
import { InterestsSection } from "@/components/interests/party-interests-section";
import Loading from "@/components/loading/loading";
import {
  PartyDonationsProvider,
  usePartyDonations,
} from "@/components/parties/party-donations-context";
import { useRequiredCountryConfig } from "@/components/providers/country-provider";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";
import { usePartyRouteDonations } from "@/hooks/use-route-donations";

import { PartyDonationTypesSection } from "./party-donation-types-section";
import { PartyDonorChurnSection } from "./party-donor-churn-section";
import { PartyDonorConcentrationSection } from "./party-donor-concentration-section";
import { PartyDonorListSection } from "./party-donor-list-section";
import { PartyDonorTypesSection } from "./party-donor-types-section";
import {
  PartyDonorsOverviewEmptySection,
  PartyDonorsOverviewSection,
} from "./party-donors-overview-section";
import { PartyOriginalReceivers } from "./party-original-receivers";

interface PartyDonorsClientPageProps {
  party: Party;
  ssrStats?: PartyDonorStats | null;
  latestYearInProgress: boolean;
  donorInterests?: DonorInterestMap;
}

const PartyDonorInterestsSection = ({
  donorInterests,
}: {
  donorInterests: DonorInterestMap;
}) => {
  const {
    state: { donations, isPending },
    meta: { party },
  } = usePartyDonations();

  const scope = useMemo<InterestsScope>(
    () => ({ kind: "party", party }),
    [party],
  );

  return (
    <InterestsSection.Provider
      scope={scope}
      donations={donations}
      donorInterests={donorInterests}
    >
      <InterestsSection.Frame>
        <InterestsSection.Intro />
        {isPending ? (
          <InterestsSection.LoadingChart />
        ) : (
          <InterestsSection.Chart />
        )}
        <InterestsSection.Findings />
      </InterestsSection.Frame>
    </InterestsSection.Provider>
  );
};

export const PartyDonorsClientPage = ({
  party,
  ssrStats,
  latestYearInProgress,
  donorInterests,
}: PartyDonorsClientPageProps) => {
  const country = useRequiredCountryConfig();
  const tData = useTranslations("data");
  const {
    donations: filteredDonations,
    hasData,
    isPending: isPendingClientDonations,
    error,
    isEmptyFiltered,
    resetFilters,
  } = usePartyRouteDonations(party);

  if (!ssrStats && isPendingClientDonations) {
    return <Loading heightClass="h-[80vh]" />;
  }

  if (!isPendingClientDonations && (error || !hasData)) {
    return <div>{tData("error")}</div>;
  }

  return (
    <PartyDonationsProvider
      party={party}
      donations={filteredDonations}
      isPending={isPendingClientDonations}
      ssrStats={ssrStats ?? null}
      latestYearInProgress={latestYearInProgress}
    >
      {/* Only the filtered content is replaced; the unfiltered summary stays. */}
      {!isPendingClientDonations && isEmptyFiltered ? (
        <PartyDonorsOverviewEmptySection>
          <FilterEmptyState onReset={resetFilters} />
        </PartyDonorsOverviewEmptySection>
      ) : (
        <>
          <PartyDonorsOverviewSection />

          {hasFeature(country, Features.Donors) ? (
            <>
              <PartyDonorConcentrationSection />
              <PartyDonorChurnSection />
            </>
          ) : null}

          {hasFeature(country, Features.DonorType) ? (
            <PartyDonorTypesSection />
          ) : null}

          {hasFeature(country, Features.DonationType) ? (
            <PartyDonationTypesSection />
          ) : null}

          <PartyOriginalReceivers />

          {hasFeature(country, Features.DonorInterests) && donorInterests ? (
            <PartyDonorInterestsSection donorInterests={donorInterests} />
          ) : null}

          <PartyDonorListSection />
        </>
      )}
    </PartyDonationsProvider>
  );
};
