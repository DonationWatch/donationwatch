import type { AddressCountryCode } from "@donationwatch/core/types/country";
import type { CountryConfig } from "@donationwatch/core/types/country-config";
import type { Donation } from "@donationwatch/core/types/donation";
import type { Party } from "@donationwatch/core/types/party";

import { TrackedCountry } from "@donationwatch/core/types/country";
import {
  AddressField,
  DonationField,
} from "@donationwatch/core/types/donation";
import { sumBy } from "@donationwatch/core/utils/math";

import type { OriginKey } from "./get-origin-donations";

import { getOriginDonations } from "./get-origin-donations";

/** The donations from one state of the country, or from one other country. */
export interface OriginBucket {
  key: OriginKey;
  state?: string;
  country: AddressCountryCode;
  sum: number;
  count: number;
}

/**
 * The stats behind the text of the origin pages. The pipeline stores them per
 * period for the server render; the client computes them again from the
 * loaded, filtered donations. Both sides call `computeOriginStats`.
 */
export interface OriginStats {
  // All donations of the years and parties
  sum: number;
  // Biggest first
  inCountry: OriginBucket[];
  abroad: OriginBucket[];
}

export type OriginCountry = Pick<
  CountryConfig,
  "id" | "code" | "states" | "years"
>;

export const computeOriginStatsFromGrouped = (
  country: OriginCountry,
  grouped: ReturnType<typeof getOriginDonations>,
): OriginStats => {
  const { sum, sums } = grouped;
  const isEu = country.id === TrackedCountry.europeanunion;
  const inCountry: OriginBucket[] = [];
  const abroad: OriginBucket[] = [];

  for (const [key, bucket] of sums) {
    const address = bucket.donations[0][DonationField.Address];
    const isInCountry = isEu
      ? country.states.includes(address[AddressField.State]!)
      : address[AddressField.Country] === country.code &&
        Boolean(address[AddressField.State]);

    (isInCountry ? inCountry : abroad).push({
      key,
      ...(bucket.state ? { state: bucket.state } : {}),
      country: address[AddressField.Country],
      sum: bucket.sum,
      count: bucket.donations.length,
    });
  }

  return { sum, inCountry, abroad };
};

export const computeOriginStats = (
  country: OriginCountry,
  donations: Donation[],
  parties: Party[],
  years: string[],
): OriginStats =>
  computeOriginStatsFromGrouped(
    country,
    getOriginDonations(country, donations, parties, years),
  );

/** The total of the buckets. */
export const sumOriginBuckets = (buckets: readonly OriginBucket[]) =>
  sumBy(buckets, (bucket) => bucket.sum);
