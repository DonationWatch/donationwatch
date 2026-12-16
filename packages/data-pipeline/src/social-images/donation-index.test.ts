import type { Donation, ReceiverId } from "@donationwatch/core/types/donation";

import { DonationField } from "@donationwatch/core/types/donation";
import { ANONYMIZED_DONOR_KEYWORD } from "@donationwatch/core/utils/config";
import { smallDonorsPool } from "@donationwatch/core/utils/donor";
import { describe, expect, it } from "vitest";

import { buildCountryDonationIndex, computePartyData } from "./donation-index";

const dpp = "DPP" as ReceiverId;

const donation = (donor: string, amount: number) =>
  ({
    [DonationField.DonorName]: donor,
    [DonationField.Amount]: amount,
    [DonationField.Receiver]: dpp,
    [DonationField.Date]: "2024-01-01",
  }) as Donation;

describe("party top donors", () => {
  const donations = [
    donation(smallDonorsPool("2024", "DPP"), 900),
    donation(ANONYMIZED_DONOR_KEYWORD, 500),
    donation("李蔚萸", 100),
  ];

  it("leaves out pooled donors, but keeps them in the party's totals", () => {
    const expected = {
      partyDonationsSum: 1500,
      donationCount: 3,
      top5Donors: [{ name: "李蔚萸", sum: 100, count: 1 }],
    };
    expect(computePartyData(donations, dpp)).toEqual(expected);
    expect(
      buildCountryDonationIndex(donations, new Set()).parties.get(dpp),
    ).toEqual(expected);
  });
});
