import type {
  TrackedCountry,
  TrackedCountryCode,
} from "@donationwatch/core/types/country";
import type { CountryConfig } from "@donationwatch/core/types/country-config";
import type { ExtractedDonationAddress } from "@donationwatch/core/types/donation";
import type { DonorMetaSource } from "@donationwatch/core/types/donor";

import {
  AddressField,
  DonationField,
  DonationType,
} from "@donationwatch/core/types/donation";
import { RelationKind } from "@donationwatch/core/types/donor";
import { COUNTRY_CONFIG } from "@donationwatch/core/utils/country-config";
import { currentYear, fillYears } from "@donationwatch/core/utils/date";
import { Features, hasFeature } from "@donationwatch/core/utils/features";

import type { ExtractedYearData, PartyConfig } from "../load-data/data-loader";

import { DataLoader } from "../load-data/data-loader";
import { getLoader } from "../load-data/loaders";
import { RANDOM_COLOR_MARKER, generatePartyColor } from "../load-data/util";
import { getCliFlag, promptCountries } from "../utils";
import { writeWikipediaArticles } from "../wikipedia/util";
import {
  DONOR_WITH_REL_A,
  DONOR_WITH_REL_B,
  DONOR_WITH_UBOs,
  DONOR_WITH_WIKIPEDIA_ARTICLE,
} from "./config";

const FAKE_PARTY_CONFIG: PartyConfig = {
  color: "#BADA55",
  code: "FAKE",
  short: "Fake",
  name: "Fake Party",
};

class FakeDataLoader extends DataLoader {
  parties: Record<string, PartyConfig> = {
    "Fake Party": FAKE_PARTY_CONFIG,
  };

  constructor(
    countryCode: TrackedCountryCode,
    country: TrackedCountry,
    originalDataLoader: DataLoader,
  ) {
    super(countryCode, country);
    this.parties = originalDataLoader.parties;
  }

  // Fake donorMeta with the test donor as they need a Wikipedia article
  public readonly donorMeta: DonorMetaSource = hasFeature(
    COUNTRY_CONFIG[this.country],
    Features.Donors,
  )
    ? {
        donors: {
          [DONOR_WITH_WIKIPEDIA_ARTICLE]: {
            wiki: 12345, // Fake wiki ID for testing
          },
        },
        relations: [
          [
            [DONOR_WITH_REL_A, RelationKind.family],
            [DONOR_WITH_REL_B, RelationKind.family],
          ],
        ],
      }
    : { donors: {}, relations: [] };

  // Rotates through the parties by year and row, so every run generates the same dataset.
  private pickParty(year: string, idx: number): string {
    const partyKeys = Object.keys(this.parties);
    return partyKeys[(Number(year) + idx) % partyKeys.length];
  }

  cacheFile(): string {
    // Fake data loader doesn't use cache files
    return "";
  }

  async loadYearDataToCache(): Promise<void> {
    // No-op: fake data doesn't need to load from external sources
  }

  override normalizeDonor(
    donor: string,
    address: ExtractedDonationAddress,
  ): string {
    const normalized = super.normalizeDonor(donor, address);
    return normalized === "Fake Donor 1"
      ? "Normalized Fake Donor 1"
      : normalized;
  }

  async extractYearData(year: string): Promise<ExtractedYearData[]> {
    const countryConfig = COUNTRY_CONFIG[this.country];

    const extracted: ExtractedYearData[] = [];
    let idx = 0;

    // create fake wikipedia donor donation
    extracted.push({
      idx: `fake-${year}-${idx++}`,
      [DonationField.DonorName]: DONOR_WITH_WIKIPEDIA_ARTICLE,
      [DonationField.Date]: `${year}-01-01`,
      [DonationField.Amount]: countryConfig.minPublicDonationAmount + 1,
      [DonationField.Receiver]: this.pickParty(year, idx),
      [DonationField.Address]: { [AddressField.Country]: "??" },
    } as ExtractedYearData);

    // create fake donation with UBOs
    extracted.push({
      idx: `fake-${year}-${idx++}`,
      [DonationField.DonorName]: DONOR_WITH_UBOs,
      [DonationField.UBOs]: ["Fake UBO 1", "Fake UBO 2"],
      [DonationField.Date]: `${year}-01-01`,
      [DonationField.Amount]: countryConfig.minPublicDonationAmount + 1,
      [DonationField.Receiver]: this.pickParty(year, idx),
      [DonationField.Address]: { [AddressField.Country]: "??" },
    } as ExtractedYearData);

    // Create dummy donations for donor meta relations to avoid postprocessing issues
    this.donorMeta.relations?.forEach((rel) => {
      rel.forEach(([donorName]) => {
        extracted.push({
          idx: `fake-${year}-${idx++}`,
          [DonationField.DonorName]: donorName,
          [DonationField.Date]: `${year}-01-01`,
          [DonationField.Amount]: countryConfig.minPublicDonationAmount + 1,
          [DonationField.Receiver]: this.pickParty(year, idx),
          [DonationField.Address]: { [AddressField.Country]: "??" },
        } as ExtractedYearData);
      });
    });

    // Create fake donations
    const knownPartyRequirements = countryConfig.knownPartyRequirements;
    // at least 100, so the e2e tests have enough donors per party
    const donationsPerParty =
      knownPartyRequirements?.count === -1
        ? 100
        : Math.max(100, knownPartyRequirements?.count ?? 100);

    const minAmount = countryConfig.minPublicDonationAmount + 1;
    const amountPerDonation =
      knownPartyRequirements?.count === -1 &&
      knownPartyRequirements?.sum !== -1 &&
      knownPartyRequirements?.sum !== undefined
        ? Math.max(
            minAmount,
            Math.ceil(knownPartyRequirements.sum / donationsPerParty) + 1,
          )
        : minAmount;

    Object.keys(this.parties).forEach((partyName) => {
      if (this.parties[partyName].color === RANDOM_COLOR_MARKER) {
        // same seed as `DataLoader.processYearData`, so the fake dataset gets
        // the colors of the real one
        this.parties[partyName].color = generatePartyColor(
          this.parties[partyName].code,
        );
      }

      for (let j = 0; j < donationsPerParty; j++) {
        const isEu = countryConfig.code === "EU";

        extracted.push({
          idx: `fake-${year}-${idx++}`,
          [DonationField.DonorName]: `Fake Donor ${j + 1}`,
          [DonationField.Date]: `${year}-${String(((j + 11) % 12) + 1).padStart(
            2,
            "0",
          )}-${String(26 - (j % 26)).padStart(2, "0")}`,
          [DonationField.Amount]: amountPerDonation,
          [DonationField.Receiver]: partyName,
          [DonationField.Address]:
            // if country has origin, create a state donation for the first donation
            hasFeature(countryConfig, Features.Origin) && j === 0
              ? {
                  [AddressField.Country]: isEu ? "DE" : countryConfig.code,
                  [AddressField.State]: isEu
                    ? "DE"
                    : countryConfig.states.at(0),
                }
              : { [AddressField.Country]: "??" },
          // US donations come through committees: every second one names one
          ...(countryConfig.code === "US" && j % 2 === 0
            ? {
                [DonationField.OriginalReceiver]: `Fake Committee ${(j % 6) / 2 + 1}`,
              }
            : {}),
          // if country has donationType feature, create dummy ones
          ...(hasFeature(countryConfig, Features.DonationType)
            ? { [DonationField.DonationType]: DonationType.Money }
            : {}),
        } as ExtractedYearData);
      }
    });

    return extracted;
  }
}

// `--dataset=real` replaces real data with fake data (CI's fresh checkout has
// none), so it is never the default
if (!getCliFlag("dataset")) {
  throw new Error(
    "Pass --dataset explicitly: `pnpm data:fake` uses --dataset=fake, --dataset=real overwrites real data.",
  );
}

const useCountries = await promptCountries(
  "What country to generate fake data for?",
);

const generateFakeWikipediaArticles = async (
  countryConfig: Pick<CountryConfig, "id" | "code" | "minYear">,
  donorMeta: DonorMetaSource,
) => {
  const fakeText = "This is a fake Wikipedia article for testing purposes.";
  const wikipediaArticles: Record<number, string> = {};
  const originalDataLoader = await getLoader(countryConfig.id);

  const wikiIds = new Set<number>(
    [
      ...Object.values(donorMeta.donors),
      ...Object.values(originalDataLoader.parties),
    ]
      .filter((d): d is { wiki: number } => typeof d.wiki === "number")
      .map((d) => d.wiki!),
  );

  wikiIds.forEach((id) => {
    wikipediaArticles[id] = fakeText;
  });

  await writeWikipediaArticles(countryConfig.id, wikipediaArticles);
};

const main = async () => {
  const thisYear = currentYear();
  for (const country of useCountries) {
    const countryConfig = COUNTRY_CONFIG[country];
    const originalDataLoader = await getLoader(countryConfig.id);

    const loader = new FakeDataLoader(
      countryConfig.code,
      country,
      originalDataLoader,
    );

    await loader.run(fillYears(countryConfig.minYear, thisYear));
    await generateFakeWikipediaArticles(countryConfig, loader.donorMeta);
  }
};

await main();
