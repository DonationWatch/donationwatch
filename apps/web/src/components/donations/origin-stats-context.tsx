"use client";

import type { Donation } from "@donationwatch/core/types/donation";
import type { Party } from "@donationwatch/core/types/party";
import type { OriginKey } from "@donationwatch/data/queries/get-origin-donations";
import type { OriginStats } from "@donationwatch/data/queries/origin-stats";
import type { ReactNode } from "react";

import { getOriginDonations } from "@donationwatch/data/queries/get-origin-donations";
import {
  computeOriginStats,
  computeOriginStatsFromGrouped,
} from "@donationwatch/data/queries/origin-stats";
import { createContext, use, useCallback, useMemo } from "react";

import type { RouteDonationsContextValue } from "@/components/donations/route-donations-context";

import {
  useRouteDonationsContext,
  useRouteStats,
} from "@/components/donations/route-donations-context";
import { useRequiredCountryConfig } from "@/components/providers/country-provider";

export interface OriginStatsContextValue {
  state: {
    // Null while loading a page or year range without precomputed stats
    stats: OriginStats | null;
    // The donations once they are ready, else null; for the map
    loadedDonations: Donation[] | null;
    // The donations of each bucket, for the opened rows; null until ready
    donationsByBucket: ReadonlyMap<OriginKey, Donation[]> | null;
  };
  meta: {
    years: string[];
    parties: Party[];
  };
}

const OriginStatsContext = createContext<OriginStatsContextValue | null>(null);

/** Reads the origin page stats from OriginStatsProvider. */
export function useOriginStats(): OriginStatsContextValue {
  const ctx = use(OriginStatsContext);
  if (!ctx) {
    throw new Error(
      "useOriginStats must be used within an OriginStatsProvider",
    );
  }
  return ctx;
}

interface OriginStatsProviderProps {
  // Precomputed for single years and legislative periods of the years pages
  ssrStats?: OriginStats;
  // A fixed set of receivers (a party page); the route's active parties otherwise
  parties?: Party[];
  children: ReactNode;
}

/**
 * Provides the stats behind the text of the origin pages: the precomputed
 * `ssrStats` until the donations are ready, so the server renders the text,
 * then the stats of the loaded, filtered donations. Both sides call
 * `computeOriginStats`; sections read the stats and do not know their source.
 */
export const OriginStatsProvider = ({
  ssrStats,
  parties: fixedParties,
  children,
}: OriginStatsProviderProps) => {
  const country = useRequiredCountryConfig();
  const {
    state: { loadedDonations, activeYears, activeParties },
  } = useRouteDonationsContext();
  const parties = fixedParties ?? activeParties;

  const grouped = useMemo(
    () =>
      loadedDonations
        ? getOriginDonations(country, loadedDonations, parties, activeYears)
        : null,
    [country, loadedDonations, parties, activeYears],
  );

  const compute = useCallback(
    ({ donations, activeYears }: RouteDonationsContextValue["state"]) =>
      grouped
        ? computeOriginStatsFromGrouped(country, grouped)
        : computeOriginStats(country, donations, parties, activeYears),
    [country, grouped, parties],
  );
  const stats = useRouteStats(ssrStats, compute);

  const donationsByBucket = useMemo(
    () =>
      grouped
        ? new Map(grouped.sums.map(([key, bucket]) => [key, bucket.donations]))
        : null,
    [grouped],
  );

  const value = useMemo<OriginStatsContextValue>(
    () => ({
      state: { stats, loadedDonations, donationsByBucket },
      meta: { years: activeYears, parties },
    }),
    [stats, loadedDonations, donationsByBucket, activeYears, parties],
  );

  return <OriginStatsContext value={value}>{children}</OriginStatsContext>;
};
