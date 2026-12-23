"use client";

import type { ReceiverId } from "@donationwatch/core/types/donation";
import type { ReactNode } from "react";

import { PartyField } from "@donationwatch/core/types/party";
import {
  parseAsArrayOf,
  parseAsString,
  parseAsStringLiteral,
  useQueryState,
} from "nuqs";
import { createContext, use, useMemo } from "react";

import {
  useParties,
  useRequiredCountryConfig,
} from "@/components/providers/country-provider";
import {
  type YearRange,
  useSelectedYears,
  useYearRangeParams,
} from "@/components/years/year-range-params";

import { FIELD_VIEWS, type FieldView } from "./_engine/views";

export interface FieldParamsContextValue {
  state: {
    view: FieldView;
    /** Empty stands for all parties. */
    selectedPartyIds: ReadonlySet<ReceiverId>;
    fromYear: string;
    toYear: string;
    /** The country's years from `fromYear` to `toYear`. */
    years: string[];
    /** Some years or parties are left out. */
    isFiltered: boolean;
  };
  actions: {
    setView: (view: FieldView) => void;
    toggleParty: (partyId: ReceiverId) => void;
    selectAllParties: () => void;
    setFromYear: (year: string) => void;
    setToYear: (year: string) => void;
    /** Back to all years and all parties. */
    reset: () => void;
  };
}

const FieldParamsContext = createContext<FieldParamsContextValue | null>(null);

/** Reads the selection from a Field*ParamsProvider. */
export const useFieldParams = (): FieldParamsContextValue => {
  const context = use(FieldParamsContext);
  if (!context) {
    throw new Error(
      "useFieldParams must be used within a Field*ParamsProvider",
    );
  }
  return context;
};

/** All money of the country is on the field at first. */
const useFullRange = (): YearRange => {
  const { years } = useRequiredCountryConfig();
  return { from: years[0], to: years[years.length - 1] };
};

/** Keeps the selection in the URL. Reads search params, so render it inside `<Suspense>`. */
export const FieldUrlParamsProvider = ({
  children,
}: {
  children: ReactNode;
}) => {
  const parties = useParties();
  const fullRange = useFullRange();
  const { fromYear, toYear, selectedYears, setFromYear, setToYear } =
    useYearRangeParams(fullRange);
  const [view, setView] = useQueryState(
    "view",
    parseAsStringLiteral(FIELD_VIEWS).withDefault("mixed"),
  );
  const [partiesParam, setPartiesParam] = useQueryState(
    "parties",
    parseAsArrayOf(parseAsString),
  );
  const isAllYears = fromYear === fullRange.from && toYear === fullRange.to;

  const value = useMemo<FieldParamsContextValue>(() => {
    const isKnown = new Set(parties.map((party) => party[PartyField.Id]));
    const selectedPartyIds = new Set(
      (partiesParam as ReceiverId[] | null)?.filter((id) => isKnown.has(id)),
    );
    return {
      state: {
        view,
        selectedPartyIds,
        fromYear,
        toYear,
        years: selectedYears,
        isFiltered: !isAllYears || selectedPartyIds.size > 0,
      },
      actions: {
        setView: (next) => void setView(next),
        toggleParty: (partyId) => {
          const next = new Set(selectedPartyIds);
          if (!next.delete(partyId)) next.add(partyId);
          void setPartiesParam(next.size > 0 ? [...next] : null);
        },
        selectAllParties: () => void setPartiesParam(null),
        setFromYear: (year) => void setFromYear(year),
        setToYear: (year) => void setToYear(year),
        reset: () => {
          void setPartiesParam(null);
          void setFromYear(null);
          void setToYear(null);
        },
      },
    };
  }, [
    parties,
    partiesParam,
    view,
    fromYear,
    toYear,
    selectedYears,
    isAllYears,
    setView,
    setPartiesParam,
    setFromYear,
    setToYear,
  ]);

  return <FieldParamsContext value={value}>{children}</FieldParamsContext>;
};

const inert = () => {};
const INERT_ACTIONS: FieldParamsContextValue["actions"] = {
  setView: inert,
  toggleParty: inert,
  selectAllParties: inert,
  setFromYear: inert,
  setToYear: inert,
  reset: inert,
};
const NO_SELECTED_PARTIES: ReadonlySet<ReceiverId> = new Set();

/**
 * Holds the default selection with inert actions: the server HTML and the
 * Suspense fallback before the URL can be read.
 */
export const FieldDefaultParamsProvider = ({
  children,
}: {
  children: ReactNode;
}) => {
  const { from, to } = useFullRange();
  const years = useSelectedYears(from, to);

  const value = useMemo<FieldParamsContextValue>(
    () => ({
      state: {
        view: "mixed",
        selectedPartyIds: NO_SELECTED_PARTIES,
        fromYear: from,
        toYear: to,
        years,
        isFiltered: false,
      },
      actions: INERT_ACTIONS,
    }),
    [from, to, years],
  );

  return <FieldParamsContext value={value}>{children}</FieldParamsContext>;
};
