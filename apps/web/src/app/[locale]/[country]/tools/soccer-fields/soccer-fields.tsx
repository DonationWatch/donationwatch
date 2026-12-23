"use client";

import dynamic from "next/dynamic";
import { Suspense } from "react";

import { PartySelector } from "@/components/parties/party-selector";
import { useRequiredCountryConfig } from "@/components/providers/country-provider";
import { YearRangeSelector } from "@/components/years/year-range-selector";

import { FieldCardLoading } from "./field-card-frame";
import {
  FieldDefaultParamsProvider,
  FieldUrlParamsProvider,
  useFieldParams,
} from "./field-params";

/** Parties in the selector before "Show all". */
const VISIBLE_PARTIES = 11;

/** WebGL, a worker and the pointer only exist in the browser. */
const FieldCard = dynamic(
  () => import("./field-card").then((module) => module.FieldCard),
  { ssr: false, loading: () => <FieldCardLoading /> },
);

/** Party and year selectors for the current Field*ParamsProvider. */
const FieldControls = () => {
  const country = useRequiredCountryConfig();
  const {
    state: { selectedPartyIds, fromYear, toYear },
    actions: { toggleParty, selectAllParties, setFromYear, setToYear },
  } = useFieldParams();

  return (
    <div className="mb-8 grid gap-6 lg:grid-cols-2 lg:gap-8">
      <PartySelector
        selectedPartyIds={selectedPartyIds}
        toggleParty={toggleParty}
        selectAll={selectAllParties}
        visibleCount={VISIBLE_PARTIES}
      />
      <YearRangeSelector
        countryConfig={country}
        fromYear={fromYear}
        toYear={toYear}
        setFromYear={setFromYear}
        setToYear={setToYear}
        showAllYears
      />
    </div>
  );
};

/** The tool with its default selection, before the URL can be read. */
const SoccerFieldsLoading = () => (
  <FieldDefaultParamsProvider>
    <FieldControls />
    <FieldCardLoading />
  </FieldDefaultParamsProvider>
);

export const SoccerFields = () => (
  <Suspense fallback={<SoccerFieldsLoading />}>
    <FieldUrlParamsProvider>
      <FieldControls />
      <FieldCard />
    </FieldUrlParamsProvider>
  </Suspense>
);
