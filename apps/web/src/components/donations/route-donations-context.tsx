"use client";

import type { Donation } from "@donationwatch/core/types/donation";
import type { Party } from "@donationwatch/core/types/party";
import type { ReactNode } from "react";

import { createContext, use, useMemo } from "react";

import type { FilterState } from "@/components/filter/filter-context";
import type {
  RouteDonationsStatus,
  useRouteDonations,
} from "@/hooks/use-route-donations";

import { ErrorAlert } from "@/components/alert";
import { FilterEmptyState } from "@/components/filter/filter-empty-state";
import Loading from "@/components/loading/loading";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";
import {
  usePartyRouteDonations,
  useYearsRouteDonations,
} from "@/hooks/use-route-donations";

export interface RouteDonationsContextValue {
  state: {
    donations: Donation[];
    activeYears: string[];
    activeParties: Party[];
    activeFilters: FilterState;
    isPending: boolean;
    pendingStatus: RouteDonationsStatus;
    // The donations once they are ready, else null; read this rather than `pendingStatus`
    loadedDonations: Donation[] | null;
  };
  actions: {
    resetFilters: () => void;
  };
}

export const RouteDonationsContext =
  createContext<RouteDonationsContextValue | null>(null);

/** Reads shared route donations state and filter actions from a RouteDonationsProvider. */
export function useRouteDonationsContext(): RouteDonationsContextValue {
  const ctx = use(RouteDonationsContext);
  if (!ctx) {
    throw new Error(
      "useRouteDonationsContext must be used within a RouteDonationsProvider",
    );
  }
  return ctx;
}

/**
 * The stats behind a page's text: the precomputed `ssrStats` until the route
 * donations are ready, so the server renders the text, then `compute` over the
 * loaded, filtered donations. The pipeline and `compute` must call the same
 * stats function. Pass a stable `compute` (`useCallback`). Without `ssrStats`
 * (a range or page with no precomputed stats) the result is null until ready.
 */
// Always-present stats (every range has them): never null
export function useRouteStats<T extends object>(
  ssrStats: T,
  compute: (state: RouteDonationsContextValue["state"]) => T,
): T;
export function useRouteStats<T>(
  ssrStats: T | null | undefined,
  compute: (state: RouteDonationsContextValue["state"]) => T | null,
): T | null;
export function useRouteStats<T>(
  ssrStats: T | null | undefined,
  compute: (state: RouteDonationsContextValue["state"]) => T | null,
): T | null {
  const { state } = useRouteDonationsContext();
  const isReady = state.loadedDonations !== null;

  return useMemo(
    () => (isReady ? compute(state) : (ssrStats ?? null)),
    [isReady, compute, state, ssrStats],
  );
}

const useRouteDonationsContextValue = (
  result: ReturnType<typeof useRouteDonations>,
): RouteDonationsContextValue => {
  const {
    donations,
    activeYears,
    activeParties,
    activeFilters,
    isPending,
    pendingStatus,
    resetFilters,
  } = result;

  return useMemo<RouteDonationsContextValue>(
    () => ({
      state: {
        donations,
        activeYears,
        activeParties,
        activeFilters,
        isPending,
        pendingStatus,
        loadedDonations: pendingStatus === "ready" ? donations : null,
      },
      actions: {
        resetFilters,
      },
    }),
    [
      donations,
      activeYears,
      activeParties,
      activeFilters,
      isPending,
      pendingStatus,
      resetFilters,
    ],
  );
};

interface YearsRouteDonationsProviderProps {
  years: string[];
  children: ReactNode;
}

/** Provides filtered route donations for a period (`[years]`) route. */
export const YearsRouteDonationsProvider = ({
  years,
  children,
}: YearsRouteDonationsProviderProps) => {
  const value = useRouteDonationsContextValue(useYearsRouteDonations(years));
  return (
    <RouteDonationsContext value={value}>{children}</RouteDonationsContext>
  );
};

interface PartyRouteDonationsProviderProps {
  party: Party;
  children: ReactNode;
}

/** Provides filtered route donations for a party (`party/[partyId]`) route. */
export const PartyRouteDonationsProvider = ({
  party,
  children,
}: PartyRouteDonationsProviderProps) => {
  const value = useRouteDonationsContextValue(usePartyRouteDonations(party));
  return (
    <RouteDonationsContext value={value}>{children}</RouteDonationsContext>
  );
};

interface RouteDonationsAlertProps {
  className?: string;
}

/** Renders the error alert or empty-filter state for the current route donations status. */
export const RouteDonationsAlert = ({
  className,
}: RouteDonationsAlertProps) => {
  const tData = useTranslations("data");
  const {
    state: { pendingStatus },
    actions: { resetFilters },
  } = useRouteDonationsContext();

  if (pendingStatus === "error") {
    return <ErrorAlert className={className}>{tData("error")}</ErrorAlert>;
  }
  if (pendingStatus === "empty") {
    return <FilterEmptyState onReset={resetFilters} />;
  }
  return null;
};

interface RouteDonationsGateProps {
  fallback?: ReactNode;
  children: ReactNode;
}

/** Replaces page content with `fallback` (or `RouteDonationsAlert`) when donations fail to load or filters match nothing. */
export const RouteDonationsGate = ({
  fallback,
  children,
}: RouteDonationsGateProps) => {
  const {
    state: { pendingStatus },
  } = useRouteDonationsContext();

  if (pendingStatus === "error" || pendingStatus === "empty") {
    return fallback ?? <RouteDonationsAlert />;
  }

  return children;
};

interface RouteDonationsReadyProps {
  fallback?: ReactNode;
  children: ReactNode;
}

/** Renders `children` once route donations are ready, or `fallback` (default `<Loading />`) while loading. */
export const RouteDonationsReady = ({
  fallback,
  children,
}: RouteDonationsReadyProps) => {
  const {
    state: { pendingStatus },
  } = useRouteDonationsContext();

  if (pendingStatus !== "ready") {
    return fallback === undefined ? <Loading /> : fallback;
  }

  return children;
};
