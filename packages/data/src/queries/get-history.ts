import type { CountryConfig } from "@donationwatch/core/types/country-config";

import {
  type Donation,
  DonationField,
  DonationType,
  type ReceiverId,
} from "@donationwatch/core/types/donation";
import { donationYear } from "@donationwatch/core/utils/date";

export interface HistoryEntry {
  donor: string;
  amount: number;
  date: string;
  party: ReceiverId;
  id: string;
  donationType?: DonationType;
  originalReceiver?: string;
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
    });
  });

  return history.toReversed();
};
