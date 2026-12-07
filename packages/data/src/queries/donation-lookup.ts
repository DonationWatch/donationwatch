import type { TrackedCountry } from "@donationwatch/core/types/country";
import type { DonationId, DonorId } from "@donationwatch/core/utils/entity-id";

import {
  type DonationsDocument,
  donationDocumentDonationToDonation,
  donationDocumentToDonations,
} from "@donationwatch/core/lib/api/donations-document";
import {
  type Donation,
  DonationField,
} from "@donationwatch/core/types/donation";
import { COUNTRY_CODES } from "@donationwatch/core/utils/countries";
import {
  donationIdFor,
  donorIdFromPayload,
  legacyDonorIdLookup,
  parseId,
} from "@donationwatch/core/utils/entity-id";

export interface FoundDonation {
  donation: Donation;
  donationId: DonationId;
  donorId: DonorId;
  country: TrackedCountry;
}

/**
 * Find a donation in the by-donor shard its `txn_` id points to, by computing
 * the ids of the shard's rows. No index needed.
 */
export const findDonationInShard = (
  shard: DonationsDocument,
  txnId: string,
): FoundDonation | null => {
  const parsed = parseId(txnId, "txn");
  if (!parsed) return null;

  const countryRef = { code: COUNTRY_CODES[parsed.country] };

  for (const documentDonation of shard.donations) {
    const donation = donationDocumentDonationToDonation(
      shard,
      documentDonation,
    );
    if (donationIdFor(countryRef, donation) === parsed.canonical) {
      return {
        donation,
        donationId: parsed.canonical,
        donorId: shard.donors[
          documentDonation[DonationField.DonorIndex]
        ][2] as DonorId,
        country: parsed.country,
      };
    }
  }

  return null;
};

export const findDonorDonationsInShard = (
  shard: DonationsDocument,
  donorId: string,
): Donation[] =>
  donationDocumentToDonations(
    shard,
    (donation) =>
      shard.donors[donation[DonationField.DonorIndex]][2] === donorId,
  );

/**
 * Resolve a legacy SHA-1 donor id with one file of the permanent
 * `legacy-donor-ids` table (see `legacyDonorIdLookup`).
 */
export const legacyDonorIdFromTable = (
  country: TrackedCountry,
  sha1: string,
  table: Record<string, string>,
): DonorId | null => {
  const payload = table[legacyDonorIdLookup(sha1).key];
  return payload ? donorIdFromPayload(country, payload) : null;
};
