import type { CountryConfig } from "../types/country-config";

import { DonationType } from "../types/donation";
import { DonorType } from "../types/donor";

export const enum Features {
  // default value, no special features supported
  None = 0,
  // has donations with a date containing more than the year
  Date = 1 << 0,
  // has donations with information about their origin
  Origin = 1 << 1,
  // the donations that specify donor type information
  DonorType = 1 << 2,
  // has donations with unique ids that can be used to link to the source data
  ExternalDonationIds = 1 << 3,
  // has donations with donor names
  Donors = 1 << 4,
  // has donations with donation type information (e.g. cash, in-kind, etc.)
  DonationType = 1 << 5,
  // has donations with donor/company registration numbers linkable to external registries
  DonorRegistrationNumber = 1 << 6,
  // has donor industry / policy-interest categorization metadata
  DonorInterests = 1 << 7,
  // has official election results (vote shares, seat counts) for comparison
  ElectionResults = 1 << 8,
}

export const hasFeature = (
  country: Pick<CountryConfig, "features">,
  feature: Features,
): boolean => {
  return (country.features & feature) === feature;
};

/**
 * True when the donations of a country can hold state funding, which the donor
 * charts leave out (their texts then say "excluding state funding").
 * `usedDonationTypes` and `usedDonorTypes` come from the loaded data.
 */
export const mayHaveStateFunding = (
  country: Pick<
    CountryConfig,
    "features" | "usedDonationTypes" | "usedDonorTypes"
  >,
): boolean => {
  if (!hasFeature(country, Features.DonationType)) return false;
  if (!country.usedDonationTypes) return true;
  return (
    country.usedDonationTypes.includes(DonationType.PublicFunds) ||
    (country.usedDonorTypes?.includes(DonorType.PublicFund) ?? false)
  );
};
