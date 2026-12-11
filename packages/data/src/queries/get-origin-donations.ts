import type { CountryConfig } from "@donationwatch/core/types/country-config";
import type { Party } from "@donationwatch/core/types/party";

import {
  AddressField,
  type Donation,
  DonationField,
} from "@donationwatch/core/types/donation";
import { PartyField } from "@donationwatch/core/types/party";
import { donationYear } from "@donationwatch/core/utils/date";
import { numbersSum } from "@donationwatch/core/utils/math";

/** Where donations come from: `s.<state>` for a state of the country, `c.<country>` otherwise. */
export type OriginKey = `s.${string}` | `c.${string}`;

export const getOriginDonations = (
  country: Pick<CountryConfig, "years">,
  donations: Donation[],
  parties: Party[],
  years?: string[],
): {
  count: number;
  sums: OriginPartySum[];
  sum: number;
  sumNumbers: number[];
} => {
  years ??= country.years;

  const sums: Partial<
    Record<OriginKey, { state?: string; sum: number; donations: Donation[] }>
  > = {};
  const sum: number[] = [];
  let donationsCount = 0;
  const yearsSet = new Set(years);
  const partiesSet = new Set(parties.map((p) => p[PartyField.Id]));

  donations.forEach((donation) => {
    if (!yearsSet.has(donationYear(donation))) return;
    if (!partiesSet.has(donation[DonationField.Receiver])) return;

    // we prefix state/country due to possible name collisions
    const source: OriginKey = donation[DonationField.Address][
      AddressField.State
    ]
      ? `s.${donation[DonationField.Address][AddressField.State]}`
      : `c.${donation[DonationField.Address][AddressField.Country]}`;
    const bucket = (sums[source] ??= {
      state: donation[DonationField.Address][AddressField.State],
      sum: 0,
      donations: [],
    });
    bucket.donations.push(donation);
    bucket.sum += donation[DonationField.Amount];
    donationsCount++;
    sum.push(donation[DonationField.Amount]);
  });

  const sortedSums = (Object.entries(sums) as OriginPartySum[]).toSorted(
    ([, dataA], [, dataB]) => dataB.sum - dataA.sum,
  );

  return {
    count: donationsCount,
    sums: sortedSums,
    sumNumbers: sum,
    sum: numbersSum(sum),
  };
};

export type OriginPartySum = [
  OriginKey,
  {
    state?: string;
    sum: number;
    donations: Donation[];
  },
];
