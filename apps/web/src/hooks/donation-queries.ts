import type { TrackedCountry } from "@donationwatch/core/types/country";
import type { Donation, ReceiverId } from "@donationwatch/core/types/donation";
import type { UseQueryResult } from "@tanstack/react-query";

import { QUERY_PARAM_BUILD_TS } from "@donationwatch/core/utils/config";
import { parseId } from "@donationwatch/core/utils/entity-id";

export const EMPTY_DONATIONS: Donation[] = [];

export type DonationQuerySlice = Pick<
  UseQueryResult<Donation[], Error>,
  "data" | "isLoading" | "error" | "isSuccess"
>;

interface QueryStatusSummary {
  isLoading: boolean;
  error: Error | null;
  isSuccess: boolean;
}

export interface CombinedDonationsResult extends QueryStatusSummary {
  data: Donation[];
}

export interface CombinedPartyDonationsResult extends QueryStatusSummary {
  byPartyId: ReadonlyMap<ReceiverId, Donation[]>;
}

export const donationQueryKeys = {
  byYear: (countryId: TrackedCountry, year: string) =>
    [countryId, "donations", "by-year", year] as const,
  byParty: (countryId: TrackedCountry, partyId: ReceiverId) =>
    [countryId, "donations", "by-party", partyId] as const,
  byDonor: (countryId: TrackedCountry, donorId: string) =>
    [countryId, "donations", "by-donor", donorId] as const,
  normalized: (countryId: TrackedCountry) => [countryId, "normalized"] as const,
  donorIds: (countryId: TrackedCountry) => [countryId, "donor-ids"] as const,
  detectedCountry: () => ["detected-country"] as const,
};

export const buildYearDonationsUrl = (
  countryId: TrackedCountry,
  year: string,
  buildTs: number,
): string =>
  `/data/${countryId}/donations/by-year/${year}.json?${QUERY_PARAM_BUILD_TS}=${buildTs}`;

export const buildPartyDonationsUrl = (
  countryId: TrackedCountry,
  partyId: ReceiverId,
  buildTs: number,
): string =>
  `/data/${countryId}/donations/by-party/${partyId}.json?${QUERY_PARAM_BUILD_TS}=${buildTs}`;

export const buildDonorDonationsUrl = (
  countryId: TrackedCountry,
  donorId: string,
  buildTs: number,
): string => {
  const parsed = parseId(donorId, "dnr");
  if (!parsed) {
    throw new Error(`Invalid donor id: ${donorId}`);
  }
  return `/data/${countryId}/donations/by-donor/${parsed.shard}.json?${QUERY_PARAM_BUILD_TS}=${buildTs}`;
};

export const buildNormalizedUrl = (
  countryId: TrackedCountry,
  buildTs: number,
): string =>
  `/data/${countryId}/normalized.json?${QUERY_PARAM_BUILD_TS}=${buildTs}`;

export const buildDonorIdsUrl = (
  countryId: TrackedCountry,
  buildTs: number,
): string =>
  `/data/${countryId}/donor-ids.json?${QUERY_PARAM_BUILD_TS}=${buildTs}`;

export const filterValidCountryYears = (
  countryYears: readonly string[],
  years: readonly string[],
): string[] => years.filter((year) => countryYears.includes(year));

const summarizeQueryStatus = (
  results: readonly DonationQuerySlice[],
): QueryStatusSummary => ({
  isLoading: results.some((r) => r.isLoading),
  error: results.find((r) => r.error)?.error ?? null,
  isSuccess: results.every((r) => r.isSuccess),
});

const hasSameStatus = (
  prev: QueryStatusSummary,
  next: QueryStatusSummary,
): boolean =>
  prev.isLoading === next.isLoading &&
  prev.error === next.error &&
  prev.isSuccess === next.isSuccess;

const flattenDonationResults = (
  results: readonly DonationQuerySlice[],
): Donation[] => {
  const nonEmpty: Donation[][] = [];

  for (const result of results) {
    if (result.data && result.data.length > 0) {
      nonEmpty.push(result.data);
    }
  }

  if (nonEmpty.length === 0) return EMPTY_DONATIONS;
  if (nonEmpty.length === 1) return nonEmpty[0];

  return nonEmpty.flat();
};

const buildPartyDonationsMap = (
  partyIds: readonly ReceiverId[],
  results: readonly DonationQuerySlice[],
): ReadonlyMap<ReceiverId, Donation[]> => {
  const byPartyId = new Map<ReceiverId, Donation[]>();
  const len = Math.min(partyIds.length, results.length);
  for (let i = 0; i < len; i++) {
    const data = results[i]?.data;
    if (data) {
      byPartyId.set(partyIds[i], data);
    }
  }
  return byPartyId;
};

export const combineDonationQueries = (
  results: readonly DonationQuerySlice[],
): CombinedDonationsResult => ({
  data: flattenDonationResults(results),
  ...summarizeQueryStatus(results),
});

/**
 * Creates a referentially stable combiner for `useQueries` over donation arrays.
 * Recomputes the flattened `data` array only when per-query `data` references
 * change, avoiding O(N) re-flattening and deep structural sharing on renders.
 */
export const createStableDonationQueriesCombiner = () => {
  let prevDataRefs: (Donation[] | undefined)[] = [];
  let prevData: Donation[] = EMPTY_DONATIONS;
  let prevResult: CombinedDonationsResult | null = null;

  return (results: readonly DonationQuerySlice[]): CombinedDonationsResult => {
    const dataUnchanged =
      results.length === prevDataRefs.length &&
      results.every((result, index) => result.data === prevDataRefs[index]);

    const data = dataUnchanged ? prevData : flattenDonationResults(results);
    const status = summarizeQueryStatus(results);

    if (
      prevResult &&
      data === prevResult.data &&
      hasSameStatus(prevResult, status)
    ) {
      return prevResult;
    }

    prevDataRefs = results.map((r) => r.data);
    prevData = data;
    prevResult = { data, ...status };
    return prevResult;
  };
};

export const combinePartyDonationQueries = (
  partyIds: readonly ReceiverId[],
  results: readonly DonationQuerySlice[],
): CombinedPartyDonationsResult => ({
  byPartyId: buildPartyDonationsMap(partyIds, results),
  ...summarizeQueryStatus(results),
});

export const createStablePartyDonationsCombiner = () => {
  let prevPartyIds: readonly ReceiverId[] = [];
  let prevDataRefs: (Donation[] | undefined)[] = [];
  let prevByPartyId: ReadonlyMap<ReceiverId, Donation[]> = new Map();
  let prevResult: CombinedPartyDonationsResult | null = null;

  return (
    partyIds: readonly ReceiverId[],
    results: readonly DonationQuerySlice[],
  ): CombinedPartyDonationsResult => {
    const entriesUnchanged =
      partyIds.length === prevPartyIds.length &&
      results.length === prevDataRefs.length &&
      partyIds.every((id, index) => id === prevPartyIds[index]) &&
      results.every((result, index) => result.data === prevDataRefs[index]);

    const byPartyId = entriesUnchanged
      ? prevByPartyId
      : buildPartyDonationsMap(partyIds, results);
    const status = summarizeQueryStatus(results);

    if (
      prevResult &&
      byPartyId === prevResult.byPartyId &&
      hasSameStatus(prevResult, status)
    ) {
      return prevResult;
    }

    prevPartyIds = [...partyIds];
    prevDataRefs = results.map((r) => r.data);
    prevByPartyId = byPartyId;
    prevResult = { byPartyId, ...status };
    return prevResult;
  };
};
