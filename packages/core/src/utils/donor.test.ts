import { describe, expect, test } from "vitest";

import type { Donation, ReceiverId } from "../types/donation";

import { AddressField, DonationField } from "../types/donation";
import {
  ANONYMIZED_DONOR_KEYWORD,
  DONOR_TO_PARTY_BY_YEAR,
  REDACTED_DONOR_KEYWORD,
} from "./config";
import {
  getDonationDonorName,
  getDonorName,
  isDonorToPartyByYear,
  isRedactedDonor,
} from "./donor";

const mockT = (
  key: "anonymizedDonor" | "redactedDonor" | "donorToPartyByYear",
  values?: { year?: string },
) => (values?.year ? `${key}:${values.year}` : key);

describe("donor sentinel predicates", () => {
  test("isRedactedDonor checks leading redacted keyword character", () => {
    expect(isRedactedDonor(`${REDACTED_DONOR_KEYWORD}123`)).toBe(true);
    expect(isRedactedDonor("Jane Doe")).toBe(false);
    expect(isRedactedDonor("")).toBe(false);
  });

  test("isDonorToPartyByYear checks leading party-by-year keyword character", () => {
    expect(isDonorToPartyByYear(`${DONOR_TO_PARTY_BY_YEAR}_2024`)).toBe(true);
    expect(isDonorToPartyByYear("Jane Doe")).toBe(false);
    expect(isDonorToPartyByYear("")).toBe(false);
  });
});

describe("getDonorName & getDonationDonorName", () => {
  test("translates anonymized donor sentinel", () => {
    expect(getDonorName(ANONYMIZED_DONOR_KEYWORD, mockT)).toBe(
      "anonymizedDonor",
    );
  });

  test("translates redacted donor sentinel", () => {
    expect(getDonorName(`${REDACTED_DONOR_KEYWORD}42`, mockT)).toBe(
      "redactedDonor",
    );
  });

  test("translates donor-to-party-by-year sentinel with extracted year", () => {
    expect(getDonorName(`${DONOR_TO_PARTY_BY_YEAR}_2023`, mockT)).toBe(
      "donorToPartyByYear:2023",
    );
  });

  test("returns regular donor names unchanged", () => {
    expect(getDonorName("Acme Corp", mockT)).toBe("Acme Corp");
  });

  test("getDonationDonorName delegates using DonationField.DonorName", () => {
    const donation: Donation = {
      [DonationField.Id]: "1",
      [DonationField.Amount]: 1000,
      [DonationField.Date]: "2024-01-01",
      [DonationField.DonorName]: `${DONOR_TO_PARTY_BY_YEAR}_2024`,
      [DonationField.Receiver]: "CDU" as ReceiverId,
      [DonationField.Address]: { [AddressField.Country]: "DE" },
    };

    expect(getDonationDonorName(donation, mockT)).toBe(
      "donorToPartyByYear:2024",
    );
  });
});
