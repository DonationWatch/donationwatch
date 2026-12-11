"use client";

import type { CountryConfig } from "@donationwatch/core/types/country-config";
import type { Party } from "@donationwatch/core/types/party";
import type { ReactNode } from "react";

import { FilterProvider } from "@/components/filter/filter-context";
import { CountryProvider } from "@/components/providers/country-provider";
import { GlobalSearch } from "@/components/search/global-search";

export interface CountryLayoutProvidersProps {
  countryConfig: CountryConfig;
  parties: Party[];
  children: ReactNode;
}

export function CountryLayoutProviders({
  countryConfig,
  parties,
  children,
}: CountryLayoutProvidersProps) {
  return (
    <CountryProvider countryConfig={countryConfig} parties={parties}>
      <FilterProvider>
        <GlobalSearch.Provider>
          {children}
          <GlobalSearch.Dialog />
        </GlobalSearch.Provider>
      </FilterProvider>
    </CountryProvider>
  );
}
