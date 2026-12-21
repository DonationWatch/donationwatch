import { describe, expect, test } from "vitest";

import { DonationType } from "../types/donation";
import { DonorType } from "../types/donor";
import { Features, hasFeature, mayHaveStateFunding } from "./features";

describe("hasFeature", () => {
  test("checks bitmask flags", () => {
    const country = { features: Features.Date | Features.DonationType };
    expect(hasFeature(country, Features.Date)).toBe(true);
    expect(hasFeature(country, Features.DonationType)).toBe(true);
    expect(hasFeature(country, Features.DonorType)).toBe(false);
  });
});

describe("mayHaveStateFunding", () => {
  test("returns false when Features.DonationType is absent", () => {
    expect(
      mayHaveStateFunding({
        features: Features.Date,
        usedDonationTypes: [DonationType.PublicFunds],
        usedDonorTypes: [DonorType.PublicFund],
      }),
    ).toBe(false);
  });

  test("returns true when Features.DonationType is set and usedDonationTypes is omitted", () => {
    expect(
      mayHaveStateFunding({
        features: Features.DonationType,
      }),
    ).toBe(true);
  });

  test("returns true when usedDonationTypes includes PublicFunds", () => {
    expect(
      mayHaveStateFunding({
        features: Features.DonationType,
        usedDonationTypes: [DonationType.Money, DonationType.PublicFunds],
        usedDonorTypes: [DonorType.Individual],
      }),
    ).toBe(true);
  });

  test("returns true when usedDonorTypes includes PublicFund", () => {
    expect(
      mayHaveStateFunding({
        features: Features.DonationType,
        usedDonationTypes: [DonationType.Money],
        usedDonorTypes: [DonorType.PublicFund],
      }),
    ).toBe(true);
  });

  test("returns false when neither PublicFunds donation type nor PublicFund donor type is used", () => {
    expect(
      mayHaveStateFunding({
        features: Features.DonationType,
        usedDonationTypes: [DonationType.Money, DonationType.DonationsAndFees],
        usedDonorTypes: [DonorType.Individual, DonorType.Company],
      }),
    ).toBe(false);
  });
});
