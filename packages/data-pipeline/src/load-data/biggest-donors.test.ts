import type { Donation, ReceiverId } from "@donationwatch/core/types/donation";

import { TrackedCountry } from "@donationwatch/core/types/country";
import { DonationField } from "@donationwatch/core/types/donation";
import { PartyStatField } from "@donationwatch/core/types/party-stats";
import { ANONYMIZED_DONOR_KEYWORD } from "@donationwatch/core/utils/config";
import { COUNTRY_CONFIG } from "@donationwatch/core/utils/country-config";
import { smallDonorsPool } from "@donationwatch/core/utils/donor";
import { describe, expect, test } from "vitest";

import { buildBiggestDonors } from "./biggest-donors";

const donation = (donor: string, amount: number, date: string) =>
  ({
    [DonationField.Id]: `${donor}-${date}`,
    [DonationField.DonorName]: donor,
    [DonationField.Amount]: amount,
    [DonationField.Date]: date,
    [DonationField.Receiver]: "DPP" as ReceiverId,
  }) as Donation;

const country = { ...COUNTRY_CONFIG[TrackedCountry.taiwan], years: ["2024"] };

describe("buildBiggestDonors", () => {
  test("ranks donors by their total sum", () => {
    const donors = buildBiggestDonors(country, [
      donation("A", 100, "2024-01-01"),
      donation("B", 150, "2024-01-02"),
      donation("A", 100, "2024-01-03"),
    ]);

    expect(donors.map(({ name, sum }) => [name, sum])).toEqual([
      ["A", 200],
      ["B", 150],
    ]);
    expect(
      donors[0].partyYearSums["2024"]["DPP" as ReceiverId][
        PartyStatField.Count
      ],
    ).toBe(2);
  });

  test("leaves out pooled donors", () => {
    const donors = buildBiggestDonors(country, [
      donation(ANONYMIZED_DONOR_KEYWORD, 1_000, "2024-01-01"),
      donation(smallDonorsPool("2024", "DPP"), 1_000, "2024-01-01"),
      donation("A", 100, "2024-01-01"),
    ]);

    expect(donors.map(({ name }) => name)).toEqual(["A"]);
  });
});
