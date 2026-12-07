import type { Donation } from "../types/donation";

import { DonationField } from "../types/donation";
import {
  ANONYMIZED_DONOR_KEYWORD,
  DONOR_TO_PARTY_BY_YEAR,
  REDACTED_DONOR_KEYWORD,
} from "./config";

export type DonorTranslator = (
  key: "anonymizedDonor" | "redactedDonor" | "donorToPartyByYear",
  values?: { year?: string },
) => string;

export const getDonationDonorName = (d: Donation, t: DonorTranslator) => {
  const donor = d[DonationField.DonorName];
  return getDonorName(donor, t);
};

export const getDonorName = (donor: string, t: DonorTranslator) => {
  if (donor === ANONYMIZED_DONOR_KEYWORD) {
    return t("anonymizedDonor");
  } else if (isRedactedDonor(donor)) {
    return t("redactedDonor");
  } else if (isDonorToPartyByYear(donor)) {
    const [, year] = donor.split("_");
    return t("donorToPartyByYear", {
      year,
    });
  }
  return donor;
};

export const isRedactedDonor = (donor: string) => {
  return donor[0] === REDACTED_DONOR_KEYWORD;
};

export const isDonorToPartyByYear = (donor: string) => {
  return donor[0] === DONOR_TO_PARTY_BY_YEAR;
};

export const isUnnamedDonor = (donor: string) => {
  return (
    donor === ANONYMIZED_DONOR_KEYWORD ||
    isRedactedDonor(donor) ||
    isDonorToPartyByYear(donor)
  );
};
