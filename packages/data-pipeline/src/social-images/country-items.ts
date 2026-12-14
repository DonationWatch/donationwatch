import type { TrackedCountry } from "@donationwatch/core/types/country";
import type { CountryConfig } from "@donationwatch/core/types/country-config";
import type { DonorMetaSource } from "@donationwatch/core/types/donor";
import type { BigDonor } from "@donationwatch/data/loader/biggest-donors";
import type { PartyYearStatsByYear } from "@donationwatch/data/loader/party-year-stats";

import { PartyField } from "@donationwatch/core/types/party";
import { currentYear } from "@donationwatch/core/utils/date";
import { donorIdFor } from "@donationwatch/core/utils/entity-id";
import { Features, hasFeature } from "@donationwatch/core/utils/features";
import { getBiggestDonors } from "@donationwatch/data/loader/biggest-donors";
import { getParties } from "@donationwatch/data/loader/parties";
import { getPartyYearStatsByYear } from "@donationwatch/data/loader/party-year-stats";
import { getCountryConfig } from "@donationwatch/data/queries/get-country-config";

import type { CountryDonationIndex } from "./donation-index";
import type { CountryRenderItem } from "./generate-images-worker";

import { getDonations } from "../load-donations";
import {
  EMPTY_DONOR_DATA,
  EMPTY_PARTY_DATA,
  buildCountryDonationIndex,
} from "./donation-index";

const loadDonorMeta = async (
  countryConfig: CountryConfig,
): Promise<DonorMetaSource> => {
  const donorMetaModule = await import(
    `../data/${countryConfig.code.toLowerCase()}/donor-meta.ts`
  ).catch(() => ({ default: { donors: {} } }));
  return donorMetaModule.default ?? { donors: {} };
};

const prepareCountryDonors = (
  countryConfig: CountryConfig,
  biggestDonors: BigDonor[],
  donorMeta: DonorMetaSource,
  index: CountryDonationIndex,
): BigDonor[] => {
  const donorsToRender: BigDonor[] = [...biggestDonors];
  const existingDonorIds = new Set(biggestDonors.map((d) => d.id));

  if (!donorMeta.donors) return donorsToRender;

  for (const [donorName, meta] of Object.entries(donorMeta.donors)) {
    if (!meta.wiki) continue;
    const id = donorIdFor(countryConfig, donorName);
    if (existingDonorIds.has(id)) continue;

    const precomputed = index.donors.get(donorName);
    if (!precomputed || precomputed.donationCount === 0) continue;

    existingDonorIds.add(id);
    donorsToRender.push({
      id,
      name: donorName,
      sum: precomputed.totalSum,
      partyYearSums: {},
    });
  }

  return donorsToRender;
};

export const buildCountryRenderItems = async (
  country: TrackedCountry,
): Promise<{
  countryConfig: CountryConfig;
  yearSums: PartyYearStatsByYear;
  items: CountryRenderItem[];
}> => {
  const [countryConfig, donations, yearSums, biggestDonors, parties] =
    await Promise.all([
      getCountryConfig(country),
      getDonations(country),
      getPartyYearStatsByYear(country),
      getBiggestDonors(country),
      getParties(country),
    ]);

  const includeDonors = hasFeature(countryConfig, Features.Donors);
  const donorMeta = includeDonors
    ? await loadDonorMeta(countryConfig)
    : { donors: {} };

  const targetDonorNames = new Set<string>();
  if (includeDonors) {
    for (const d of biggestDonors) {
      targetDonorNames.add(d.name);
    }
    for (const [donorName, meta] of Object.entries(donorMeta.donors ?? {})) {
      if (meta.wiki) {
        targetDonorNames.add(donorName);
      }
    }
  }

  const index = buildCountryDonationIndex(donations, targetDonorNames);
  const items: CountryRenderItem[] = [{ kind: "cover", relPath: "cover.png" }];

  if (includeDonors) {
    const donors = prepareCountryDonors(
      countryConfig,
      biggestDonors,
      donorMeta,
      index,
    );
    for (const donor of donors) {
      items.push({
        kind: "donor",
        relPath: `donors/${donor.id}.png`,
        donor,
        precomputed: index.donors.get(donor.name) ?? EMPTY_DONOR_DATA,
      });
    }
  }

  for (const party of parties) {
    const partyId = party[PartyField.Id];
    items.push({
      kind: "party",
      relPath: `parties/${partyId}.png`,
      partyId,
      precomputed: index.parties.get(partyId) ?? EMPTY_PARTY_DATA,
    });
  }

  for (const years of countryConfig.legislativeYears ?? []) {
    items.push({
      kind: "years",
      relPath: `years/${years.at(0)}-${years.at(-1)}.png`,
      years,
    });
  }

  const thisYear = currentYear();
  for (const year of countryConfig.years) {
    if (year > thisYear) continue;
    items.push({
      kind: "years",
      relPath: `years/${year}.png`,
      years: [year],
    });
  }

  return { countryConfig, yearSums, items };
};
