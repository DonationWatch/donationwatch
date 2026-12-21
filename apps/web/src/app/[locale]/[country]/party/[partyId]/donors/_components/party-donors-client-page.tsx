"use client";

import type { CountryElectionResults } from "@donationwatch/core/types/election-results";
import type { DonorInterestMap } from "@donationwatch/core/types/interests";
import type { Party } from "@donationwatch/core/types/party";
import type { ClientPartyDonorStats } from "@donationwatch/data/queries/get-party-donor-stats";

import { Features, hasFeature } from "@donationwatch/core/utils/features";
import { useMemo } from "react";

import type { InterestsScope } from "@/components/interests/interests-context";
import type { PartyDonorTypeAnswer } from "@/components/parties/party-donor-type-answer";

import {
  PartyRouteDonationsProvider,
  RouteDonationsAlert,
  RouteDonationsGate,
  RouteDonationsReady,
} from "@/components/donations/route-donations-context";
import { InterestsSection } from "@/components/interests/party-interests-section";
import Loading from "@/components/loading/loading";
import {
  PartyDonationsProvider,
  usePartyDonations,
} from "@/components/parties/party-donations-context";
import { useRequiredCountryConfig } from "@/components/providers/country-provider";

import { PartyDonationTypesSection } from "./party-donation-types-section";
import { PartyDonorChurnSection } from "./party-donor-churn-section";
import { PartyDonorConcentrationSection } from "./party-donor-concentration-section";
import { PartyDonorListSection } from "./party-donor-list-section";
import { PartyDonorTypesSection } from "./party-donor-types-section";
import {
  PartyDonorsOverviewFallbackSection,
  PartyDonorsOverviewSection,
} from "./party-donors-overview-section";
import { PartyElectionCyclesSection } from "./party-election-cycles-section";
import { PartyOriginalReceivers } from "./party-original-receivers";

interface PartyDonorsClientPageProps {
  party: Party;
  ssrStats?: ClientPartyDonorStats | null;
  latestYearInProgress: boolean;
  donorTypeAnswer: PartyDonorTypeAnswer | null;
  donorInterests?: DonorInterestMap;
  electionResults?: CountryElectionResults;
}

const PartyDonorInterestsSection = () => {
  const {
    state: { donations, stats },
    meta: { party, donorInterests },
  } = usePartyDonations();

  const scope = useMemo<InterestsScope>(
    () => ({ kind: "party", party }),
    [party],
  );

  if (!donorInterests) return null;

  return (
    <InterestsSection.Provider
      scope={scope}
      summary={stats?.interests ?? null}
      donations={donations}
      donorInterests={donorInterests}
    >
      <InterestsSection.Frame>
        <InterestsSection.Intro />
        <RouteDonationsReady fallback={<InterestsSection.LoadingChart />}>
          <InterestsSection.Chart />
        </RouteDonationsReady>
        <InterestsSection.Findings />
      </InterestsSection.Frame>
    </InterestsSection.Provider>
  );
};

/** All donor sections of the party, for the loaded (filtered) donations. */
const PartyDonorsSections = () => {
  const country = useRequiredCountryConfig();

  return (
    <>
      <PartyDonorsOverviewSection />

      {/* Who gives comes before timing and distribution: search demand is for
          donor kinds (unions, companies) and industries */}
      {hasFeature(country, Features.DonorType) ? (
        <PartyDonorTypesSection />
      ) : null}

      {hasFeature(country, Features.DonorInterests) ? (
        <PartyDonorInterestsSection />
      ) : null}

      {hasFeature(country, Features.Date) ? (
        <PartyElectionCyclesSection />
      ) : null}

      {hasFeature(country, Features.Donors) ? (
        <>
          <PartyDonorConcentrationSection />
          <PartyDonorChurnSection />
        </>
      ) : null}

      {hasFeature(country, Features.DonationType) ? (
        <PartyDonationTypesSection />
      ) : null}

      <PartyOriginalReceivers />

      <PartyDonorListSection />
    </>
  );
};

const PartyDonorsContent = () => {
  const {
    state: { loadedDonations },
    meta: { unfilteredStats },
  } = usePartyDonations();

  return (
    <RouteDonationsGate
      fallback={
        <PartyDonorsOverviewFallbackSection>
          <RouteDonationsAlert />
        </PartyDonorsOverviewFallbackSection>
      }
    >
      {/* No precomputed stats: nothing to render until the donations load */}
      {!unfilteredStats && !loadedDonations ? (
        <Loading heightClass="h-[80vh]" />
      ) : (
        <PartyDonorsSections />
      )}
    </RouteDonationsGate>
  );
};

export const PartyDonorsClientPage = ({
  party,
  ssrStats,
  latestYearInProgress,
  donorTypeAnswer,
  donorInterests,
  electionResults,
}: PartyDonorsClientPageProps) => (
  <PartyRouteDonationsProvider party={party}>
    <PartyDonationsProvider
      party={party}
      ssrStats={ssrStats ?? null}
      latestYearInProgress={latestYearInProgress}
      donorTypeAnswer={donorTypeAnswer}
      donorInterests={donorInterests}
      electionResults={electionResults}
    >
      <PartyDonorsContent />
    </PartyDonationsProvider>
  </PartyRouteDonationsProvider>
);
