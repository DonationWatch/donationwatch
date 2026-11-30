import type { CountryConfig } from "@donationwatch/core/types/country-config";
import type { Country } from "@donationwatch/core/utils/countries";
import type { DonorMetaDefinition } from "@donationwatch/core/utils/types";
import type { BigDonor } from "@donationwatch/data/loader/biggest-donors";
import type { PartyYearsSums } from "@donationwatch/data/loader/party-years-sums";

import { PartyField } from "@donationwatch/core/types/party";
import { Features, hasFeature } from "@donationwatch/core/utils/features";
import { getBiggestDonors } from "@donationwatch/data/loader/biggest-donors";
import { getParties } from "@donationwatch/data/loader/parties";
import { getPartyYearsSums } from "@donationwatch/data/loader/party-years-sums";
import { getCountryConfig } from "@donationwatch/data/queries/get-country-config";

import type { CountryDonationIndex } from "./donation-index";
import type { CountryRenderItem } from "./generate-images-worker";

import { hash } from "../load-data/util";
import { getDonations } from "../load-donations";
import {
  EMPTY_DONOR_DATA,
  EMPTY_PARTY_DATA,
  buildCountryDonationIndex,
} from "./donation-index";

const loadDonorMeta = async (
  countryConfig: CountryConfig,
): Promise<DonorMetaDefinition> => {
  const donorMetaModule = await import(
    `../data/${countryConfig.code.toLowerCase()}/donor-meta.ts`
  ).catch(() => ({ default: { donors: {} } }));
  return donorMetaModule.default ?? { donors: {} };
};

const prepareCountryDonors = (
  biggestDonors: BigDonor[],
  donorMeta: DonorMetaDefinition,
  index: CountryDonationIndex,
): BigDonor[] => {
  const donorsToRender: BigDonor[] = [...biggestDonors];
  const existingDonorIds = new Set(biggestDonors.map((d) => d.id));

  if (!donorMeta.donors) return donorsToRender;

  for (const [donorName, meta] of Object.entries(donorMeta.donors)) {
    if (!meta.wiki) continue;
    const id = hash(donorName);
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
  country: Country,
): Promise<{
  countryConfig: CountryConfig;
  yearSums: PartyYearsSums;
  items: CountryRenderItem[];
}> => {
  const [countryConfig, donations, yearSums, biggestDonors, parties] =
    await Promise.all([
      getCountryConfig(country),
      getDonations(country),
      getPartyYearsSums(country),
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
    const donors = prepareCountryDonors(biggestDonors, donorMeta, index);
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

  const currentYear = `${new Date().getFullYear()}`;
  for (const year of countryConfig.years) {
    if (year > currentYear) continue;
    items.push({
      kind: "years",
      relPath: `years/${year}.png`,
      years: [year],
    });
  }

  return { countryConfig, yearSums, items };
};
