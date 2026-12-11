import type { ReceiverId } from "@donationwatch/core/types/donation";

import { PartyStatField } from "@donationwatch/core/types/party-stats";
import { describe, expect, test } from "vitest";

import {
  getSinglePartyYearAmounts,
  getSinglePartyYearsSums,
  sumPartyDonationsByYear,
} from "./party-timeline-stats";
import {
  cdu,
  donations,
  fdp,
  partyYearSums,
  spd,
} from "./party-year-sums.test-fixtures";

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

describe("sumPartyDonationsByYear", () => {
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
