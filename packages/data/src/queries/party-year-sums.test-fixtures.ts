import type { Donation, ReceiverId } from "@donationwatch/core/types/donation";
import type { Party } from "@donationwatch/core/types/party";

import {
  AddressField,
  DonationField,
} from "@donationwatch/core/types/donation";
import { PartyField } from "@donationwatch/core/types/party";
import { PartyStatField } from "@donationwatch/core/types/party-stats";

import type { PartyYearStatsByYear } from "../loader/party-year-stats";

// Party year sums and the donations behind their 2022 and 2023 entries, for
// the tests of the server stats and their client counterparts.

export const makeParty = (id: string): Party => ({
  [PartyField.Id]: id as ReceiverId,
  [PartyField.Name]: id,
  [PartyField.Short]: id,
  [PartyField.Sum]: 0,
  [PartyField.Color]: "#000000",
  [PartyField.Years]: ["2022", "2024"],
});

export const cdu = "CDU" as ReceiverId;
export const spd = "SPD" as ReceiverId;
export const fdp = "FDP" as ReceiverId;

export const partyYearSums: PartyYearStatsByYear = {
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

// The donations behind the 2022 and 2023 party year sums, plus one for a
// party that is not listed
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
export const donations = [
  donation("1", cdu, 60_000, "2022-01-01"),
  donation("2", cdu, 40_000, "2022-06-01"),
  donation("3", spd, 40_000, "2022-04-01"),
  donation("4", cdu, 50_000, "2023-03-01"),
  ...[1, 2, 3, 4].map((i) => donation(`s${i}`, spd, 50_000, "2023-11-01")),
  donation("x", "AFD" as ReceiverId, 10_000, "2023-01-01"),
];

export const parties = [makeParty(cdu), makeParty(spd), makeParty(fdp)];
