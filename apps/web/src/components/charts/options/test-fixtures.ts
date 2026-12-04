import type { CountryConfig } from "@donationwatch/core/types/country-config";
import type {
  Donation,
  DonationType,
  ReceiverId,
} from "@donationwatch/core/types/donation";
import type { DonorType } from "@donationwatch/core/types/donor";
import type { Party } from "@donationwatch/core/types/party";
import type { BrowserBasedLocale } from "@donationwatch/core/utils/locales";

import { TrackedCountry } from "@donationwatch/core/types/country";
import { DonationField } from "@donationwatch/core/types/donation";
import { PartyField } from "@donationwatch/core/types/party";
import { expect } from "vitest";

export const TEST_LOCALE = "en-US" as BrowserBasedLocale;

export const PARTY_A = [
  "party-a" as ReceiverId,
  "Party A Full",
  "PA",
  "#e11d48",
] as unknown as Party;

export const PARTY_B = [
  "party-b" as ReceiverId,
  "Party B Full",
  "PB",
  "#2563eb",
] as unknown as Party;

export const PARTY_C = [
  "party-c" as ReceiverId,
  "Party C Full",
  "PC",
  "#16a34a",
] as unknown as Party;

export const PARTIES_MAP = {
  [PARTY_A[PartyField.Id]]: PARTY_A,
  [PARTY_B[PartyField.Id]]: PARTY_B,
  [PARTY_C[PartyField.Id]]: PARTY_C,
} as Record<ReceiverId, Party>;

export const TEST_COUNTRY = {
  id: TrackedCountry.germany,
  currency: "EUR",
  minPublicDonationAmount: 35000,
  years: ["2024", "2025"],
  markers: { dates: [] },
} as unknown as CountryConfig;

export function makeTestDonation(overrides: {
  id: string;
  donor?: string;
  receiver: ReceiverId;
  amount: number;
  date: string;
  donorType?: DonorType;
  donationType?: DonationType;
}): Donation {
  const row: unknown[] = [];
  row[DonationField.Id] = overrides.id;
  row[DonationField.DonorName] = overrides.donor ?? "Donor";
  row[DonationField.Receiver] = overrides.receiver;
  row[DonationField.Amount] = overrides.amount;
  row[DonationField.Date] = overrides.date;
  row[DonationField.DonorType] = overrides.donorType;
  row[DonationField.DonationType] = overrides.donationType;
  return row as unknown as Donation;
}

export function assertBalancedDivs(html: string) {
  const opens = (html.match(/<div\b/g) ?? []).length;
  const closes = (html.match(/<\/div>/g) ?? []).length;
  expect(opens).toBe(closes);
}
