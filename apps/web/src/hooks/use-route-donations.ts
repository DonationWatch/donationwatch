"use client";

import type { Donation } from "@donationwatch/core/types/donation";
import type { Party } from "@donationwatch/core/types/party";

import { getPartiesByYears } from "@donationwatch/data/queries/get-parties-by-years";
import { useEffect, useMemo } from "react";

import type { DonationQuerySlice } from "@/hooks/donation-queries";

import {
  useParties,
  useRequiredCountryConfig,
} from "@/components/providers/country-provider";
import { EMPTY_DONATIONS } from "@/hooks/donation-queries";
import {
  useDonationsByDonorId,
  useDonationsByParty,
  useDonationsByYears,
} from "@/hooks/use-api";
import {
  hasPendingFilterDonationSync,
  useFilterEngine,
} from "@/hooks/use-filter-engine";
import { useScrollToHash } from "@/hooks/use-scroll-to-hash";

export type RouteDonationsStatus = "loading" | "error" | "empty" | "ready";

interface UseRouteDonationsOptions {
  years?: string[];
}

const resolveRouteDonationsStatus = (
  isLoading: boolean,
  error: Error | null,
  hasData: boolean,
  isEmptyFiltered: boolean,
): RouteDonationsStatus => {
  if (isLoading) return "loading";
  if (error || !hasData) return "error";
  if (isEmptyFiltered) return "empty";
  return "ready";
};

export const useRouteDonations = (
  query: DonationQuerySlice,
  options?: UseRouteDonationsOptions,
) => {
  const country = useRequiredCountryConfig();
  const parties = useParties();
  const {
    state: { isFiltered, filteredYears, filteredDonations, activeFilters },
    actions,
  } = useFilterEngine();
  const { setDonations, resetFilters } = actions;

  const { data, isLoading, error, isSuccess } = query;
  const hasData = data !== undefined;
  const rawDonations = data ?? EMPTY_DONATIONS;

  useEffect(() => {
    if (isSuccess && !error) {
      setDonations(rawDonations);
    }
  }, [isSuccess, error, rawDonations, setDonations]);

  const isSyncing = hasPendingFilterDonationSync({
    dataDonations: isSuccess ? rawDonations : undefined,
    filterDonations: filteredDonations,
    isFiltered,
  });

  const isPending = isLoading || isSyncing;
  const isEmptyFiltered = isFiltered && filteredDonations.length === 0;

  const sourceYears = options?.years ?? country.years;

  const activeYears = useMemo(
    () =>
      isFiltered
        ? sourceYears.filter((year) => filteredYears.includes(year))
        : sourceYears,
    [sourceYears, isFiltered, filteredYears],
  );

  const activeParties = useMemo(
    () => getPartiesByYears(activeYears, parties),
    [activeYears, parties],
  );

  useScrollToHash(isSuccess);

  return {
    rawDonations,
    hasData,
    donations: filteredDonations,
    activeYears,
    activeParties,
    activeFilters,
    isLoading,
    isSyncing,
    isPending,
    error,
    isSuccess,
    isFiltered,
    isEmptyFiltered,
    status: resolveRouteDonationsStatus(
      isLoading,
      error,
      hasData,
      isEmptyFiltered,
    ),
    pendingStatus: resolveRouteDonationsStatus(
      isPending,
      error,
      hasData,
      isEmptyFiltered,
    ),
    resetFilters,
    filterActions: actions,
  };
};

export const useYearsRouteDonations = (years: string[]) => {
  const country = useRequiredCountryConfig();
  const query = useDonationsByYears(country, years);
  return useRouteDonations(query, { years });
};

export const usePartyRouteDonations = (party: Party, years?: string[]) => {
  const country = useRequiredCountryConfig();
  const query = useDonationsByParty(country, party);
  return useRouteDonations(query, { years });
};

export const useDonorRouteDonations = (
  donorId: string,
  initialDonations?: Donation[],
) => {
  const country = useRequiredCountryConfig();
  const query = useDonationsByDonorId(country, donorId, initialDonations);
  return useRouteDonations(query);
};
