import type { CountryConfig } from "@donationwatch/core/types/country-config";

import {
  type DonationType,
  type Donation,
  DonationField,
  type ReceiverId,
} from "@donationwatch/core/types/donation";
import { donationYear } from "@donationwatch/core/utils/date";
import {
  type DonationId,
  donationIdFor,
} from "@donationwatch/core/utils/entity-id";

export interface HistoryEntry {
  donor: string;
  amount: number;
  date: string;
  party: ReceiverId;
  id: string;
  donationType?: DonationType;
  originalReceiver?: string;
  // the official document that lists the donation, see `DonationField`
  sourceDocument?: string;
  // only set for same-day duplicates; an input of the donation's `txn_` id
  duplicateIndex?: number;
}

export const getHistory = (
  country: CountryConfig,
  donations: Donation[],
  years?: string[],
): HistoryEntry[] => {
  const history: HistoryEntry[] = [];
  years ??= country.years;

  const yearsSet = new Set(years);
  donations.forEach((donation) => {
    const year = donationYear(donation);
    if (!yearsSet.has(year)) return;

    history.push({
      id: donation[DonationField.Id],
      donor: donation[DonationField.DonorName],
      amount: donation[DonationField.Amount],
      date: donation[DonationField.Date],
      party: donation[DonationField.Receiver],
      donationType: donation[DonationField.DonationType],
      ...(donation[DonationField.OriginalReceiver]
        ? { originalReceiver: donation[DonationField.OriginalReceiver] }
        : undefined),
      ...(donation[DonationField.SourceDocument]
        ? { sourceDocument: donation[DonationField.SourceDocument] }
        : undefined),
      ...(donation[DonationField.DuplicateIndex] !== undefined
        ? { duplicateIndex: donation[DonationField.DuplicateIndex] }
        : undefined),
    });
  });

  return history.toReversed();
};

/**
 * The `txn_` id of a history entry. Computed on demand, not stored on the
 * entry: history tables are virtualized and only hash the visible rows.
 */
export const historyEntryDonationId = (
  country: CountryConfig,
  entry: HistoryEntry,
): DonationId =>
  donationIdFor(country, {
    [DonationField.DonorName]: entry.donor,
    [DonationField.Receiver]: entry.party,
    [DonationField.Date]: entry.date,
    [DonationField.Amount]: entry.amount,
    [DonationField.DuplicateIndex]: entry.duplicateIndex,
  });
