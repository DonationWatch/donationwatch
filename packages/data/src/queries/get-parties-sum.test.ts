import type { CountryConfig } from "@donationwatch/core/types/country-config";
import type { Donation, ReceiverId } from "@donationwatch/core/types/donation";
import type { Party } from "@donationwatch/core/types/party";

import {
  AddressField,
  DonationField,
} from "@donationwatch/core/types/donation";
import { PartyField } from "@donationwatch/core/types/party";
import { PartyStatField } from "@donationwatch/core/types/party-stats";
import { describe, expect, test } from "vitest";

import type { PartyYearStatsByYear } from "../loader/party-year-stats";

import {
  getPartiesSum,
  getSinglePartyYearAmounts,
  getSinglePartyYearsSums,
  sumDonationsByParty,
  sumPartyDonationsByYear,
} from "./get-parties-sum";

const makeParty = (id: string): Party => ({
  [PartyField.Id]: id as ReceiverId,
  [PartyField.Name]: id,
  [PartyField.Short]: id,
  [PartyField.Sum]: 0,
  [PartyField.Color]: "#000000",
  [PartyField.Years]: ["2022", "2024"],
});

const cdu = "CDU" as ReceiverId;
const spd = "SPD" as ReceiverId;
const fdp = "FDP" as ReceiverId;

const partyYearSums: PartyYearStatsByYear = {
  "2022": {
    [cdu]: {
      [PartyStatField.Sum]: 100_000,
      [PartyStatField.Count]: 2,
      [PartyStatField.LastDonation]: "2022-06-01",
    },
    [spd]: {
      [PartyStatField.Sum]: 40_000,
      [PartyStatField.Count]: 1,
      [PartyStatField.LastDonation]: "2022-04-01",
    },
  },
  "2023": {
    [cdu]: {
      [PartyStatField.Sum]: 50_000,
      [PartyStatField.Count]: 1,
      [PartyStatField.LastDonation]: "2023-03-01",
    },
    [spd]: {
      [PartyStatField.Sum]: 200_000,
      [PartyStatField.Count]: 4,
      [PartyStatField.LastDonation]: "2023-11-01",
    },
  },
  "2024": {
    [fdp]: {
      [PartyStatField.Sum]: 75_000,
      [PartyStatField.Count]: 3,
      [PartyStatField.LastDonation]: "2024-08-01",
    },
  },
};

describe("getPartiesSum", () => {
  test("aggregates sums and counts for selected years and parties sorted descending", () => {
    const result = getPartiesSum(
      {} as CountryConfig,
      partyYearSums,
      [makeParty("CDU"), makeParty("SPD"), makeParty("FDP")],
      ["2022", "2023"],
    );

    expect(result.sum).toBe(390_000);
    expect(result.count).toBe(8);
    expect(result.sums).toEqual([
      [spd, { sum: 240_000, count: 5 }],
      [cdu, { sum: 150_000, count: 3 }],
      [fdp, { sum: 0, count: 0 }],
    ]);
  });

  test("ignores parties not in the requested party list and years not in the filter", () => {
    const result = getPartiesSum(
      {} as CountryConfig,
      partyYearSums,
      [makeParty("CDU")],
      ["2022"],
    );

    expect(result.sum).toBe(100_000);
    expect(result.count).toBe(2);
    expect(result.sums).toEqual([[cdu, { sum: 100_000, count: 2 }]]);
  });
});

describe("getSinglePartyYearsSums", () => {
  test("extracts only years containing stats for the target party", () => {
    expect(getSinglePartyYearsSums(partyYearSums, cdu)).toEqual({
      "2022": {
        [PartyStatField.Sum]: 100_000,
        [PartyStatField.Count]: 2,
        [PartyStatField.LastDonation]: "2022-06-01",
      },
      "2023": {
        [PartyStatField.Sum]: 50_000,
        [PartyStatField.Count]: 1,
        [PartyStatField.LastDonation]: "2023-03-01",
      },
    });
    expect(getSinglePartyYearsSums(partyYearSums, fdp)).toEqual({
      "2024": {
        [PartyStatField.Sum]: 75_000,
        [PartyStatField.Count]: 3,
        [PartyStatField.LastDonation]: "2024-08-01",
      },
    });
  });

  test("returns empty object when party has no entries", () => {
    expect(
      getSinglePartyYearsSums(partyYearSums, "UNKNOWN" as ReceiverId),
    ).toEqual({});
  });
});

describe("sumDonationsByParty", () => {
  // The donations behind the 2022 and 2023 party year sums
  const donation = (
    id: string,
    receiver: ReceiverId,
    amount: number,
    date: string,
  ): Donation => ({
    [DonationField.Id]: id,
    [DonationField.DonorName]: `Donor ${id}`,
    [DonationField.Amount]: amount,
    [DonationField.Date]: date,
    [DonationField.Receiver]: receiver,
    [DonationField.Address]: { [AddressField.Country]: "DE" },
  });
  const donations = [
    donation("1", cdu, 60_000, "2022-01-01"),
    donation("2", cdu, 40_000, "2022-06-01"),
    donation("3", spd, 40_000, "2022-04-01"),
    donation("4", cdu, 50_000, "2023-03-01"),
    ...[1, 2, 3, 4].map((i) => donation(`s${i}`, spd, 50_000, "2023-11-01")),
    donation("x", "AFD" as ReceiverId, 10_000, "2023-01-01"),
  ];
  const parties = [makeParty(cdu), makeParty(spd), makeParty(fdp)];
  const years = ["2022", "2023"];

  test("matches getPartiesSum over the same donations", () => {
    const fromYearSums = getPartiesSum(
      { years } as CountryConfig,
      partyYearSums,
      parties,
      years,
    );

    expect(sumDonationsByParty(donations, parties)).toEqual({
      sum: fromYearSums.sum,
      sums: fromYearSums.sums,
    });
  });

  test("per-year totals match the party year sums", () => {
    for (const party of [cdu, spd]) {
      expect(sumPartyDonationsByYear(donations, party)).toEqual(
        getSinglePartyYearAmounts(partyYearSums, party),
      );
    }
    expect(getSinglePartyYearAmounts(partyYearSums, cdu)).toEqual({
      "2022": 100_000,
      "2023": 50_000,
    });
  });
});
