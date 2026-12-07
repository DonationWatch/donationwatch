"use client";

import type { CountryConfig } from "@donationwatch/core/types/country-config";
import type { ReceiverId } from "@donationwatch/core/types/donation";
import type { Party } from "@donationwatch/core/types/party";
import type { ReactNode } from "react";

import { PartyField } from "@donationwatch/core/types/party";
import { createContext, use } from "react";

interface CountryContextValue {
  countryConfig: CountryConfig;
  parties: Party[];
}

export type PartiesMap = Record<ReceiverId, Party>;

const CountryContext = createContext<CountryContextValue | null>(null);

export interface CountryProviderProps {
  countryConfig: CountryConfig;
  parties?: Party[];
  children: ReactNode;
}

export const CountryProvider = ({
  countryConfig,
  parties = [],
  children,
}: CountryProviderProps) => {
  return (
    <CountryContext value={{ countryConfig, parties }}>
      {children}
    </CountryContext>
  );
};

export const useRequiredCountryConfig = (): CountryConfig => {
  const ctx = use(CountryContext);
  if (!ctx) {
    throw new Error("useCountryConfig must be used within a CountryProvider");
  }
  return ctx.countryConfig;
};

export const useOptionalCountryConfig = (): CountryConfig | null => {
  const ctx = use(CountryContext);
  return ctx?.countryConfig ?? null;
};

export const useParties = (): Party[] => {
  const ctx = use(CountryContext);
  if (!ctx) {
    throw new Error("useParties must be used within a CountryProvider");
  }
  return ctx.parties;
};

export const usePartiesMap = (): PartiesMap => {
  const parties = useParties();
  const partiesMap: PartiesMap = {};

  parties.forEach((party) => {
    partiesMap[party[PartyField.Id]] = party;
  });

  return partiesMap;
};

/**
 * Look up a party by an untyped id, e.g. a chart node id. The membership
 * check is what makes the `ReceiverId` cast safe.
 */
export const findParty = (
  partiesMap: PartiesMap,
  id: string,
): Party | undefined =>
  Object.hasOwn(partiesMap, id) ? partiesMap[id as ReceiverId] : undefined;

export const useParty = (partyId: ReceiverId): Party => {
  const partiesMap = usePartiesMap();
  return partiesMap[partyId] as Party;
};
