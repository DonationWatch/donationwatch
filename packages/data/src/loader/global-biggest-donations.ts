import type {
  TrackedCountry,
  Currency,
} from "@donationwatch/core/types/country";
import type { ReceiverId } from "@donationwatch/core/types/donation";
import type { DonorType } from "@donationwatch/core/types/donor";

export interface GlobalBiggestDonation {
  id: string;
  donor: string;
  donorId: string;
  country: TrackedCountry;
  party: ReceiverId;
  amount: number;
  currency: Currency;
  amountInEur: number;
  date: string;
  donorType?: DonorType;
}

export interface GlobalBiggestDonor {
  donor: string;
  donorId: string;
  country: TrackedCountry;
  sum: number;
  currency: Currency;
  sumInEur: number;
  donationCount: number;
}

export const getGlobalBiggestDonations = async (): Promise<
  GlobalBiggestDonation[]
> => {
  const dataModule = await import("../countries/global/biggest-donations");
  return dataModule.default;
};

export const getGlobalBiggestDonors = async (): Promise<
  GlobalBiggestDonor[]
> => {
  const dataModule = await import("../countries/global/biggest-donors");
  return dataModule.default;
};
