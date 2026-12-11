"use client";

import type { Donation } from "@donationwatch/core/types/donation";
import type { Party } from "@donationwatch/core/types/party";
import type { PartyDonorStats } from "@donationwatch/data/queries/get-party-donor-stats";
import type { ReactNode } from "react";

import { createContext, use, useMemo } from "react";

export interface PartyDonationsContextValue {
  state: {
    donations: Donation[];
    isPending: boolean;
  };
  meta: {
    party: Party;
    ssrStats: PartyDonorStats | null;
    latestYearInProgress: boolean;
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
  donations: Donation[];
  isPending: boolean;
  ssrStats: PartyDonorStats | null;
  latestYearInProgress: boolean;
  children: ReactNode;
}

/** Provides party donations, loading state, and SSR metadata to sections on the party donors page. */
export const PartyDonationsProvider = ({
  party,
  donations,
  isPending,
  ssrStats,
  latestYearInProgress,
  children,
}: PartyDonationsProviderProps) => {
  const value = useMemo<PartyDonationsContextValue>(
    () => ({
      state: { donations, isPending },
      meta: { party, ssrStats, latestYearInProgress },
    }),
    [donations, isPending, party, ssrStats, latestYearInProgress],
  );

  return (
    <PartyDonationsContext value={value}>{children}</PartyDonationsContext>
  );
};
