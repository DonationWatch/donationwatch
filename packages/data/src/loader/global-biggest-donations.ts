import type {
  TrackedCountry,
  Currency,
} from "@donationwatch/core/types/country";
import type { ReceiverId } from "@donationwatch/core/types/donation";
import type { DonorType } from "@donationwatch/core/types/donor";
import type { DonorId } from "@donationwatch/core/utils/entity-id";

export interface GlobalBiggestDonation {
  id: string;
  donor: string;
  donorId: DonorId;
  country: TrackedCountry;
  party: ReceiverId;
  amount: number;
  currency: Currency;
  amountInEur: number;
  date: string;
  donorType?: DonorType;
  // only set for same-day duplicates; an input of the donation's `txn_` id
  duplicateIndex?: number;
}

export interface GlobalBiggestDonor {
  donor: string;
  donorId: DonorId;
  country: TrackedCountry;
  sum: number;
  currency: Currency;
  sumInEur: number;
  donationCount: number;
  // the donor's sum per receiving party, in the source currency, biggest first
  parties: { party: ReceiverId; sum: number }[];
}

export const getGlobalBiggestDonations = async (): Promise<
  GlobalBiggestDonation[]
> => {
  const dataModule =
    await import("@donationwatch/data/countries/global/biggest-donations");
  return dataModule.default;
};

export const getGlobalBiggestDonors = async (): Promise<
  GlobalBiggestDonor[]
> => {
  const dataModule =
    await import("@donationwatch/data/countries/global/biggest-donors");
  return dataModule.default;
};
