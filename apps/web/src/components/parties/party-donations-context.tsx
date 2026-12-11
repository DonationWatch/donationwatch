"use client";

import type { Donation } from "@donationwatch/core/types/donation";
import type { Party } from "@donationwatch/core/types/party";
import type { ClientPartyDonorStats } from "@donationwatch/data/queries/get-party-donor-stats";
import type { ReactNode } from "react";

import { createContext, use, useMemo } from "react";

import { useRouteDonationsContext } from "@/components/donations/route-donations-context";

import type { PartyDonorTypeAnswer } from "./party-donor-type-answer";

export interface PartyDonationsContextValue {
  state: {
    donations: Donation[];
    isPending: boolean;
  };
  meta: {
    party: Party;
    ssrStats: ClientPartyDonorStats | null;
    latestYearInProgress: boolean;
    donorTypeAnswer: PartyDonorTypeAnswer | null;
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
  children: ReactNode;
}

/** Provides party donations (from RouteDonationsProvider), loading state, and SSR metadata to sections on the party donors page. */
export const PartyDonationsProvider = ({
  party,
  ssrStats,
  latestYearInProgress,
  donorTypeAnswer,
  children,
}: PartyDonationsProviderProps) => {
  const {
    state: { donations, isPending },
  } = useRouteDonationsContext();

  const value = useMemo<PartyDonationsContextValue>(
    () => ({
      state: { donations, isPending },
      meta: { party, ssrStats, latestYearInProgress, donorTypeAnswer },
    }),
    [
      donations,
      isPending,
      party,
      ssrStats,
      latestYearInProgress,
      donorTypeAnswer,
    ],
  );

  return (
    <PartyDonationsContext value={value}>{children}</PartyDonationsContext>
  );
};
