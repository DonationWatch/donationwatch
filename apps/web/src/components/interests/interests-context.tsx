"use client";

import type { Donation } from "@donationwatch/core/types/donation";
import type {
  DonorInterestMap,
  MacroDomainExposureStats,
  TagExposureStats,
} from "@donationwatch/core/types/interests";
import type { Party } from "@donationwatch/core/types/party";
import type { InterestsSummary } from "@donationwatch/data/queries/aggregate-interests";

import {
  buildDonorInterestLookup,
  expandInterestsSummary,
  getActiveMacroDomainStats,
  getActiveTagStats,
} from "@donationwatch/data/queries/aggregate-interests";
import { createContext, use, useMemo, useState } from "react";

import { useRequiredCountryConfig } from "@/components/providers/country-provider";

export type ViewMode = "exposure" | "core";

export type InterestsScope =
  | { kind: "party"; party: Party }
  | { kind: "years"; years: string[] };

export interface InterestsContextValue {
  state: {
    viewMode: ViewMode;
    isGrouped: boolean;
    donations: readonly Donation[];
    // False while a scope without precomputed totals loads its donations
    hasSummary: boolean;
    totalPartyDonations: number;
    totalTrackedExposure: number;
    sortedTags: TagExposureStats[];
    sortedMacroDomains: MacroDomainExposureStats[];
  };
  actions: {
    setViewMode: (mode: ViewMode) => void;
    setIsGrouped: (grouped: boolean) => void;
  };
  meta: {
    scope: InterestsScope;
    interestMap: DonorInterestMap;
  };
}

export const InterestsContext = createContext<InterestsContextValue | null>(
  null,
);

/** Reads shared interests state, actions, and scope metadata from InterestsProvider. */
export function useInterestsContext(): InterestsContextValue {
  const ctx = use(InterestsContext);
  if (!ctx) {
    throw new Error(
      "useInterestsContext must be used within an InterestsProvider",
    );
  }
  return ctx;
}

interface InterestsProviderProps {
  scope: InterestsScope;
  /**
   * The totals behind the text. The page decides where they come from:
   * precomputed for the server render, then summarized from the loaded
   * donations. Null while a scope without precomputed totals loads.
   */
  summary: InterestsSummary | null;
  // The loaded donations, for the chart
  donations: readonly Donation[];
  donorInterests: DonorInterestMap;
  children: React.ReactNode;
}

const EMPTY_SUMMARY: InterestsSummary = {
  total: 0,
  tracked: { core: 0, partial: 0 },
  tags: {},
  domains: {},
};

/** Provides aggregated industry/lobby-group state and display controls for a party or year-range scope. */
export const InterestsProvider = ({
  scope,
  summary,
  donations,
  donorInterests,
  children,
}: InterestsProviderProps) => {
  const [viewMode, setViewMode] = useState<ViewMode>("exposure");
  const [isGrouped, setIsGrouped] = useState(true);

  const countryConfig = useRequiredCountryConfig();
  const interestMap = useMemo(
    () => buildDonorInterestLookup(countryConfig, donorInterests),
    [countryConfig, donorInterests],
  );

  const { totalPartyDonations, tagStats, macroDomainStats, tracked } = useMemo(
    () => expandInterestsSummary(summary ?? EMPTY_SUMMARY),
    [summary],
  );

  const totalTrackedExposure =
    viewMode === "exposure" ? tracked.core + tracked.partial : tracked.core;

  const sortedTags = useMemo(() => {
    return getActiveTagStats(tagStats, viewMode);
  }, [tagStats, viewMode]);

  const sortedMacroDomains = useMemo(() => {
    return getActiveMacroDomainStats(macroDomainStats, viewMode);
  }, [macroDomainStats, viewMode]);

  const value = useMemo<InterestsContextValue>(
    () => ({
      state: {
        viewMode,
        isGrouped,
        donations,
        hasSummary: summary !== null,
        totalPartyDonations,
        totalTrackedExposure,
        sortedTags,
        sortedMacroDomains,
      },
      actions: {
        setViewMode,
        setIsGrouped,
      },
      meta: {
        scope,
        interestMap,
      },
    }),
    [
      viewMode,
      isGrouped,
      donations,
      summary,
      totalPartyDonations,
      totalTrackedExposure,
      sortedTags,
      sortedMacroDomains,
      scope,
      interestMap,
    ],
  );

  return <InterestsContext value={value}>{children}</InterestsContext>;
};
