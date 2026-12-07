import type { Donation } from "@donationwatch/core/types/donation";
import type {
  DonationId,
  DonorId,
  IdCountry,
  PartyId,
} from "@donationwatch/core/utils/entity-id";

import { DonationField } from "@donationwatch/core/types/donation";
import {
  donationIdFor,
  donorIdFor,
  generateDonationId,
  idPayload,
  legacyDonorIdLookup,
  partyIdFor,
} from "@donationwatch/core/utils/entity-id";
import { sha1Sync } from "@donationwatch/core/utils/hash";

type CountryRef = IdCountry;

/**
 * Number rows that share (donor, party, date, amount) so each gets its own
 * `txn_` id. The first row keeps no field; later rows store 1, 2, … in source
 * order. Such rows are identical in every id input, so which one gets which
 * index only matters if they differ in other fields (e.g. state).
 */
export const assignDuplicateIndexes = (
  country: CountryRef,
  donations: Donation[],
): void => {
  const seen = new Map<string, number>();

  for (const donation of donations) {
    // the id with index 0 identifies the (donor, party, date, amount) group
    const key = generateDonationId(country.code, {
      donorId: donorIdFor(country, donation[DonationField.DonorName]),
      partyId: partyIdFor(country, donation[DonationField.Receiver]),
      date: donation[DonationField.Date],
      amount: donation[DonationField.Amount],
    });

    const index = seen.get(key) ?? 0;
    seen.set(key, index + 1);

    if (index > 0) {
      donation[DonationField.DuplicateIndex] = index;
    } else {
      delete donation[DonationField.DuplicateIndex];
    }
  }
};

/**
 * Fails the build if two different donor names or receivers share an id
 * (they differ only by case/whitespace/Unicode form, or a hash collision),
 * or if two donations share a `txn_` id.
 */
export const assertUniqueEntityIds = (
  country: CountryRef,
  donations: Donation[],
): void => {
  const donorNames = new Map<DonorId, string>();
  const receivers = new Map<PartyId, string>();
  const donationIds = new Map<DonationId, Donation>();

  for (const donation of donations) {
    const donorName = donation[DonationField.DonorName];
    const donorId = donorIdFor(country, donorName);
    const knownName = donorNames.get(donorId);
    if (knownName === undefined) {
      donorNames.set(donorId, donorName);
    } else if (knownName !== donorName) {
      throw new Error(
        `Donor id collision (${donorId}): ${JSON.stringify(knownName)} and ${JSON.stringify(donorName)}. Merge them via donor normalization.`,
      );
    }

    const receiver = donation[DonationField.Receiver];
    const partyId = partyIdFor(country, receiver);
    const knownReceiver = receivers.get(partyId);
    if (knownReceiver === undefined) {
      receivers.set(partyId, receiver);
    } else if (knownReceiver !== receiver) {
      throw new Error(
        `Party id collision (${partyId}): ${JSON.stringify(knownReceiver)} and ${JSON.stringify(receiver)}`,
      );
    }

    const donationId = donationIdFor(country, donation);
    const knownDonation = donationIds.get(donationId);
    if (knownDonation) {
      throw new Error(
        `Donation id collision (${donationId}): ${JSON.stringify(knownDonation)} and ${JSON.stringify(donation)}`,
      );
    }
    donationIds.set(donationId, donation);
  }
};

// file (first sha1 hex char) -> shortened sha1 key -> 16-char `dnr_` payload
export type LegacyDonorIdTable = Record<string, Record<string, string>>;

/**
 * Maps the old SHA-1 donor ids (`sha1(donorName)`) to the new `dnr_` ids,
 * so old donor URLs can 308-redirect. Fails on a shortened-key collision.
 */
export const buildLegacyDonorIdTable = (
  country: CountryRef,
  donorNames: Iterable<string>,
): LegacyDonorIdTable => {
  const table: LegacyDonorIdTable = {};

  for (const name of new Set(donorNames)) {
    const { file, key } = legacyDonorIdLookup(sha1Sync(name));
    const payload = idPayload(donorIdFor(country, name));

    table[file] ??= {};
    const known = table[file][key];
    if (known !== undefined && known !== payload) {
      throw new Error(
        `Legacy donor id table collision for key ${file}${key} (${JSON.stringify(name)})`,
      );
    }
    table[file][key] = payload;
  }

  return table;
};
