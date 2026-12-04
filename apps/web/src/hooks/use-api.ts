import type {
  DonationsDocument,
  DonationsDocumentWithoutDonorIds,
} from "@donationwatch/core/lib/api/donations-document";

import "client-only";
import type {
  CountryConfig,
  UnloadedCountryConfig,
} from "@donationwatch/core/types/country-config";
import type { Party } from "@donationwatch/core/types/party";
import type { TransparencyAnonymisation } from "@donationwatch/core/types/transparency";
import type { CountryCode } from "@donationwatch/core/utils/countries";
import type { Donation } from "@donationwatch/core/utils/types";
import type { UseQueryOptions } from "@tanstack/react-query";

import { donationDocumentToDonations } from "@donationwatch/core/lib/api/donations-document";
import { PartyField } from "@donationwatch/core/types/party";
import { normalizeSearch } from "@donationwatch/core/utils/string";
import { DonationField } from "@donationwatch/core/utils/types";
import { getBuild } from "@donationwatch/data/loader/build";
import { useQueries, useQuery } from "@tanstack/react-query";
import { useState } from "react";

import {
  buildDonorDonationsUrl,
  buildDonorIdsUrl,
  buildNormalizedUrl,
  buildPartyDonationsUrl,
  buildYearDonationsUrl,
  createStableDonationQueriesCombiner,
  createStablePartyDonationsCombiner,
  donationQueryKeys,
  filterValidCountryYears,
} from "./donation-queries";

export type {
  CombinedDonationsResult,
  CombinedPartyDonationsResult,
} from "./donation-queries";

const jsonFetcher = <T = unknown>(
  input: RequestInfo,
  init?: RequestInit,
): Promise<T> =>
  fetch(input, init).then((res) => {
    if (!res.ok)
      throw new Error(`Network response was not ok: ${res.status}`, {
        cause: res,
      });
    return res.json();
  });

const createPartyDonationsQueryOptions = (
  country: CountryConfig,
  party: Party,
  build: number,
): UseQueryOptions<Donation[], Error> => {
  const partyId = party[PartyField.Id];
  return {
    queryKey: donationQueryKeys.byParty(country.id, partyId),
    queryFn: () =>
      jsonFetcher<DonationsDocumentWithoutDonorIds>(
        buildPartyDonationsUrl(country.id, partyId, build),
      ).then((document) => donationDocumentToDonations(document)),
  };
};

export const useDonationsByYears = (
  country: CountryConfig,
  years: string[],
) => {
  const build = getBuild(country.id).t;
  const [combine] = useState(createStableDonationQueriesCombiner);
  const validYears = filterValidCountryYears(country.years, years);

  return useQueries({
    queries: validYears.map((year): UseQueryOptions<Donation[], Error> => ({
      queryKey: donationQueryKeys.byYear(country.id, year),
      queryFn: () =>
        jsonFetcher<DonationsDocumentWithoutDonorIds>(
          buildYearDonationsUrl(country.id, year, build),
        ).then((document) => donationDocumentToDonations(document)),
    })),
    combine,
  });
};

export const useDonationsByParty = (country: CountryConfig, party: Party) => {
  const build = getBuild(country.id).t;

  return useQuery<Donation[], Error>(
    createPartyDonationsQueryOptions(country, party, build),
  );
};

export const useDonationsByParties = (
  country: CountryConfig,
  parties: Party[],
) => {
  const build = getBuild(country.id).t;
  const [combine] = useState(createStablePartyDonationsCombiner);
  const partyIds = parties.map((party) => party[PartyField.Id]);

  return useQueries({
    queries: parties.map((party) =>
      createPartyDonationsQueryOptions(country, party, build),
    ),
    combine: (results) => combine(partyIds, results),
  });
};

export interface UseNormalizedData {
  donorFilters?: UnloadedCountryConfig["donorFilters"];
  receiverFilters?: UnloadedCountryConfig["receiverFilters"];
  filteredDonors: string[];
  filteredReceivers: string[];
  normalizedDonors: [string, string[]][];
  normalizedReceivers: [string, string[]][];
  anonymisation?: TransparencyAnonymisation;
}

export const useNormalized = (country: CountryConfig) => {
  const build = getBuild(country.id).t;

  return useQuery<UseNormalizedData>({
    queryKey: donationQueryKeys.normalized(country.id),
    queryFn: () => jsonFetcher(buildNormalizedUrl(country.id, build)),
  });
};

export const useDonorNames = (country: CountryConfig) => {
  const build = getBuild(country.id).t;

  return useQuery({
    queryKey: donationQueryKeys.donorIds(country.id),
    queryFn: () =>
      jsonFetcher<{ donors: string[] }>(
        buildDonorIdsUrl(country.id, build),
      ).then((data) =>
        data.donors.map<[name: string, search: string]>((name) => [
          name,
          normalizeSearch(name),
        ]),
      ),
  });
};

export const useDonationsByDonorId = (
  country: CountryConfig,
  donorId: string,
  initialData?: Donation[],
) => {
  const build = getBuild(country.id).t;

  return useQuery<Donation[], Error>({
    queryKey: donationQueryKeys.byDonor(country.id, donorId),
    initialData,
    queryFn: () =>
      jsonFetcher<DonationsDocument>(
        buildDonorDonationsUrl(country.id, donorId, build),
      ).then((data) =>
        // Filter donations by donor ID
        donationDocumentToDonations(data, (donation) => {
          const [, , /* name */ /* ubos */ donationDonorId] =
            data.donors[donation[DonationField.DonorIndex]];
          return donationDonorId === donorId;
        }),
      ),
  });
};

export const useDetectedCountry = () => {
  return useQuery<{ country: CountryCode | null }>({
    queryKey: donationQueryKeys.detectedCountry(),
    queryFn: () =>
      jsonFetcher<{ country: CountryCode | null }>(`/api/v1/country`),
  });
};
