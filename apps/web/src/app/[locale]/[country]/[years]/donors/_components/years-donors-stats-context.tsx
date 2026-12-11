"use client";

import type { DonorInterestMap } from "@donationwatch/core/types/interests";
import type { YearsDonorsStats } from "@donationwatch/data/queries/years-donors-stats";
import type { ReactNode } from "react";

import { PartyField } from "@donationwatch/core/types/party";
import { computeYearsDonorsStats } from "@donationwatch/data/queries/years-donors-stats";
import { createContext, use, useCallback, useMemo } from "react";

import type { RouteDonationsContextValue } from "@/components/donations/route-donations-context";
import type { DonorSumsByPartyCount } from "@/components/donors/years-donor-histogram-text";

import {
  useRouteDonationsContext,
  useRouteStats,
} from "@/components/donations/route-donations-context";
import { groupDonorSumsByPartyCount } from "@/components/donors/years-donor-histogram-text";

export interface YearsDonorsStatsContextValue {
  state: {
    // Null while loading a year range without precomputed stats
    stats: YearsDonorsStats | null;
    // The donor lists of the histogram rows; null until the donations are ready
    donorSumsByPartyCount: DonorSumsByPartyCount | null;
  };
  meta: {
    years: string[];
    donorInterests?: DonorInterestMap;
  };
}

const YearsDonorsStatsContext =
  createContext<YearsDonorsStatsContextValue | null>(null);

/** Reads the years donors page stats from YearsDonorsStatsProvider. */
export function useYearsDonorsStats(): YearsDonorsStatsContextValue {
  const ctx = use(YearsDonorsStatsContext);
  if (!ctx) {
    throw new Error(
      "useYearsDonorsStats must be used within a YearsDonorsStatsProvider",
    );
  }
  return ctx;
}

interface YearsDonorsStatsProviderProps {
  // Precomputed for single years and legislative periods
  ssrStats?: YearsDonorsStats;
  donorInterests?: DonorInterestMap;
  children: ReactNode;
}

/**
 * Provides the stats behind the text of the years donors page: the
 * precomputed `ssrStats` until the donations are ready, so the server renders
 * the text, then the stats of the loaded, filtered donations. Sections read
 * the stats and do not know where they come from.
 */
export const YearsDonorsStatsProvider = ({
  ssrStats,
  donorInterests,
  children,
}: YearsDonorsStatsProviderProps) => {
  const compute = useCallback(
    ({
      donations,
      activeYears,
      activeParties,
    }: RouteDonationsContextValue["state"]) =>
      computeYearsDonorsStats(donations, {
        years: activeYears,
        parties: new Set(activeParties.map((party) => party[PartyField.Id])),
        donorInterests,
      }),
    [donorInterests],
  );
  const stats = useRouteStats(ssrStats, compute);
  const {
    state: { loadedDonations, activeYears, activeParties },
  } = useRouteDonationsContext();
  const donorSumsByPartyCount = useMemo(
    () =>
      loadedDonations
        ? groupDonorSumsByPartyCount(
            loadedDonations,
            activeYears,
            activeParties,
          )
        : null,
    [loadedDonations, activeYears, activeParties],
  );

  const value = useMemo<YearsDonorsStatsContextValue>(
    () => ({
      state: { stats, donorSumsByPartyCount },
      meta: { years: activeYears, donorInterests },
    }),
    [stats, donorSumsByPartyCount, activeYears, donorInterests],
  );

  return (
    <YearsDonorsStatsContext value={value}>{children}</YearsDonorsStatsContext>
  );
};
