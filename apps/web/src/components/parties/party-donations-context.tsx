"use client";

import type { Donation } from "@donationwatch/core/types/donation";
import type { CountryElectionResults } from "@donationwatch/core/types/election-results";
import type { DonorInterestMap } from "@donationwatch/core/types/interests";
import type { Party } from "@donationwatch/core/types/party";
import type { ClientPartyDonorStats } from "@donationwatch/data/queries/get-party-donor-stats";
import type { ReactNode } from "react";

import { PartyField } from "@donationwatch/core/types/party";
import {
  computePartyDonorStats,
  toClientPartyDonorStats,
} from "@donationwatch/data/queries/get-party-donor-stats";
import { createContext, use, useCallback, useMemo, useState } from "react";

import type { RouteDonationsContextValue } from "@/components/donations/route-donations-context";

import {
  useRouteDonationsContext,
  useRouteStats,
} from "@/components/donations/route-donations-context";
import { useRequiredCountryConfig } from "@/components/providers/country-provider";

import type { PartyDonorTypeAnswer } from "./party-donor-type-answer";

export interface PartyDonationsContextValue {
  state: {
    // The filtered donations, for the charts behind `RouteDonationsReady`
    donations: Donation[];
    // The donations once they are ready, else null
    loadedDonations: Donation[] | null;
    /**
     * The stats behind the section texts: `ssrStats` until the donations are
     * ready, so the server renders the text, then the stats of the loaded,
     * filtered donations. Null when no donation matches.
     */
    stats: ClientPartyDonorStats | null;
  };
  meta: {
    party: Party;
    // The precomputed stats; for the headlines that must not change with the filters
    unfilteredStats: ClientPartyDonorStats | null;
    // The clock of the stats; charts that depend on the date read it too
    now: number;
    latestYearInProgress: boolean;
    donorTypeAnswer: PartyDonorTypeAnswer | null;
    // Name-keyed; set only for countries with donor interests
    donorInterests?: DonorInterestMap;
    // Set only for countries with official election results
    electionResults?: CountryElectionResults;
  };
}

export const PartyDonationsContext =
  createContext<PartyDonationsContextValue | null>(null);

/** Reads shared party donations state and server metadata from PartyDonationsProvider. */
export function usePartyDonations(): PartyDonationsContextValue {
  const ctx = use(PartyDonationsContext);
  if (!ctx) {
    throw new Error(
      "usePartyDonations must be used within a PartyDonationsProvider",
    );
  }
  return ctx;
}

interface PartyDonationsProviderProps {
  party: Party;
  ssrStats: ClientPartyDonorStats | null;
  latestYearInProgress: boolean;
  donorTypeAnswer: PartyDonorTypeAnswer | null;
  donorInterests?: DonorInterestMap;
  electionResults?: CountryElectionResults;
  children: ReactNode;
}

/**
 * Provides party donations (from RouteDonationsProvider), the stats behind the
 * section texts, and SSR metadata to sections on the party donors page. The
 * pipeline and this provider both call `computePartyDonorStats`, so sections
 * read `state.stats` and do not know where it comes from.
 */
export const PartyDonationsProvider = ({
  party,
  ssrStats,
  latestYearInProgress,
  donorTypeAnswer,
  donorInterests,
  electionResults,
  children,
}: PartyDonationsProviderProps) => {
  const {
    state: { donations, loadedDonations },
  } = useRouteDonationsContext();
  const country = useRequiredCountryConfig();
  // The clock of the stored stats, so churn and the running election cycle
  // do not change after a year boundary before the data is rebuilt. Read the
  // clock once, not on every render.
  const [now] = useState(() => ssrStats?.computedAt ?? Date.now());

  const compute = useCallback(
    ({ donations }: RouteDonationsContextValue["state"]) => {
      const computed = computePartyDonorStats(party[PartyField.Id], donations, {
        now,
        country,
        donorInterests,
      });
      return computed ? toClientPartyDonorStats(computed) : null;
    },
    [party, now, country, donorInterests],
  );
  const stats = useRouteStats(ssrStats, compute);

  const value = useMemo<PartyDonationsContextValue>(
    () => ({
      state: { donations, loadedDonations, stats },
      meta: {
        party,
        unfilteredStats: ssrStats,
        now,
        latestYearInProgress,
        donorTypeAnswer,
        donorInterests,
        electionResults,
      },
    }),
    [
      donations,
      loadedDonations,
      stats,
      party,
      ssrStats,
      now,
      latestYearInProgress,
      donorTypeAnswer,
      donorInterests,
      electionResults,
    ],
  );

  return (
    <PartyDonationsContext value={value}>{children}</PartyDonationsContext>
  );
};
