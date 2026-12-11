"use client";

import type { ReceiverId } from "@donationwatch/core/types/donation";
import type { ReactNode } from "react";

import { parseAsArrayOf, parseAsString, useQueryState } from "nuqs";
import { createContext, use, useMemo } from "react";

import { useRequiredCountryConfig } from "@/components/providers/country-provider";
import { defaultYearRange } from "@/components/years/year-range-selector";

export const MAX_PARTY_SELECTION = 4;

export interface PartyComparisonParamsContextValue {
  state: {
    selectedPartyIds: ReadonlySet<ReceiverId>;
    fromYear: string;
    toYear: string;
  };
  actions: {
    toggleParty: (partyId: ReceiverId) => void;
    setFromYear: (year: string) => void;
    setToYear: (year: string) => void;
  };
}

const PartyComparisonParamsContext =
  createContext<PartyComparisonParamsContextValue | null>(null);

/** Reads the party comparison selection from a PartyComparison*ParamsProvider. */
export const usePartyComparisonParams =
  (): PartyComparisonParamsContextValue => {
    const ctx = use(PartyComparisonParamsContext);
    if (!ctx) {
      throw new Error(
        "usePartyComparisonParams must be used within a PartyComparison*ParamsProvider",
      );
    }
    return ctx;
  };

/** Keeps the selection in the URL. Reads search params, so render it inside `<Suspense>`. */
export const PartyComparisonUrlParamsProvider = ({
  children,
}: {
  children: ReactNode;
}) => {
  const countryConfig = useRequiredCountryConfig();
  const defaultRange = defaultYearRange(countryConfig);
  const [partiesParam, setPartiesParam] = useQueryState(
    "parties",
    parseAsArrayOf(parseAsString).withDefault([]),
  );
  const [fromYear, setFromYear] = useQueryState(
    "from",
    parseAsString.withDefault(defaultRange.from),
  );
  const [toYear, setToYear] = useQueryState(
    "to",
    parseAsString.withDefault(defaultRange.to),
  );

  const value = useMemo<PartyComparisonParamsContextValue>(
    () => ({
      state: {
        selectedPartyIds: new Set(partiesParam as ReceiverId[]),
        fromYear,
        toYear,
      },
      actions: {
        toggleParty: (partyId) => {
          void setPartiesParam((prev) => {
            const next = new Set(prev);
            if (next.has(partyId)) {
              next.delete(partyId);
            } else if (next.size < MAX_PARTY_SELECTION) {
              next.add(partyId);
            }
            return Array.from(next);
          });
        },
        setFromYear: (year) => void setFromYear(year),
        setToYear: (year) => void setToYear(year),
      },
    }),
    [partiesParam, fromYear, toYear, setPartiesParam, setFromYear, setToYear],
  );

  return (
    <PartyComparisonParamsContext value={value}>
      {children}
    </PartyComparisonParamsContext>
  );
};

const inert = () => {};
const DEFAULT_ACTIONS: PartyComparisonParamsContextValue["actions"] = {
  toggleParty: inert,
  setFromYear: inert,
  setToYear: inert,
};
const NO_SELECTED_PARTIES: ReadonlySet<ReceiverId> = new Set();

/**
 * Holds the default selection (no parties, latest legislative period) with
 * inert actions: the server HTML and the Suspense fallback before the URL
 * can be read.
 */
export const PartyComparisonDefaultParamsProvider = ({
  children,
}: {
  children: ReactNode;
}) => {
  const countryConfig = useRequiredCountryConfig();
  const { from, to } = defaultYearRange(countryConfig);

  const value = useMemo<PartyComparisonParamsContextValue>(
    () => ({
      state: {
        selectedPartyIds: NO_SELECTED_PARTIES,
        fromYear: from,
        toYear: to,
      },
      actions: DEFAULT_ACTIONS,
    }),
    [from, to],
  );

  return (
    <PartyComparisonParamsContext value={value}>
      {children}
    </PartyComparisonParamsContext>
  );
};
