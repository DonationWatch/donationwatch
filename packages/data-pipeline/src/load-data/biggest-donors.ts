import type { CountryConfig } from "@donationwatch/core/types/country-config";
import type { Donation } from "@donationwatch/core/types/donation";
import type { BigDonor } from "@donationwatch/data/loader/biggest-donors";
import type { PartyYearStatsByYear } from "@donationwatch/data/loader/party-year-stats";

import { DonationField } from "@donationwatch/core/types/donation";
import { PartyStatField } from "@donationwatch/core/types/party-stats";
import { donationYear } from "@donationwatch/core/utils/date";
import { isPooledDonor } from "@donationwatch/core/utils/donor";
import { donorIdFor } from "@donationwatch/core/utils/entity-id";

/**
 * The country's biggest donors, without the entries that pool many donors.
 */
export const buildBiggestDonors = (
  country: CountryConfig,
  donations: Donation[],
): BigDonor[] => {
  const amount = 30;

  // First find the biggest donors, then build the per-party/year breakdown
  // only for those instead of for every donor.
  const donorSums = new Map<string, number>();
  for (const donation of donations) {
    const donorName = donation[DonationField.DonorName];
    if (isPooledDonor(donorName)) continue;
    donorSums.set(
      donorName,
      (donorSums.get(donorName) ?? 0) + donation[DonationField.Amount],
    );
  }
  const biggest = new Map(
    [...donorSums]
      .toSorted(([, a], [, b]) => b - a)
      .slice(0, amount)
      .map(([name, sum]) => [
        name,
        { sum, partyYearSums: {} as PartyYearStatsByYear },
      ]),
  );

  for (const donation of donations) {
    const donor = biggest.get(donation[DonationField.DonorName]);
    if (!donor) continue;
    const year = donationYear(donation);
    const receiver = donation[DonationField.Receiver];

    donor.partyYearSums[year] ??= {};
    donor.partyYearSums[year][receiver] ??= {
      [PartyStatField.Sum]: 0,
      [PartyStatField.Count]: 0,
      [PartyStatField.LastDonation]: donation[DonationField.Date],
    };
    donor.partyYearSums[year][receiver][PartyStatField.Sum] +=
      donation[DonationField.Amount];
    donor.partyYearSums[year][receiver][PartyStatField.Count]++;
  }

  return [...biggest].map(([name, { sum, partyYearSums }]) => ({
    id: donorIdFor(country, name),
    name,
    sum,
    partyYearSums,
  }));
};
