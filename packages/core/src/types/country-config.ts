import type { NonEmptyArray } from "../utils/array";
import type { LambertConformalConicParams } from "../utils/map";
import type { IsoDate, RegexPattern } from "./brand";
import type { Currency, TrackedCountry, TrackedCountryCode } from "./country";
import type { DonationType } from "./donation";
import type { DonorType } from "./donor";

// This is the raw country config containing everything relevant to the country.
// This will get stripped down before being available to the next app.
export interface CountrySourceConfig {
  readonly id: TrackedCountry;
  readonly legislativeYears?: NonEmptyArray<NonEmptyArray<string>>;

  // minimum year from which the data isn't complete yet
  readonly preliminaryDataSince?: string;
  readonly lastDonationDate?: string;
  readonly minPublicDonationAmount: number;
  readonly source: { name: string; url: string };
  readonly currency: Currency;
  readonly code: TrackedCountryCode;

  // Minimum year that this country has data for.
  // Is used to e.g. skip scraping for years that are not available for a country
  readonly minYear: string;

  // Documented update cadence from source register (e.g. annual, quarterly)
  readonly updateCadence?: "annual" | "quarterly";

  // markers in timeseries charts
  readonly markers: {
    label: string;
    dates: IsoDate[];
  };

  // list of iso state codes
  readonly states: readonly string[];

  // Which wiki language should be used when linking/load a wiki article
  readonly wikiCountry: "en" | "de";

  // features that the country has, used to determine which information can be shown
  readonly features: number;

  // Include parties if they have count over this threshold or sum over the threshold.
  // Use -1 if it should only check the other condition
  readonly knownPartyRequirements?: {
    count: number;
    sum: number;
  };

  // Lambert Conformal Conic projection parameters for the country
  readonly projection?: LambertConformalConicParams;

  // filter out donations by donor
  readonly donorFilters?: RegexPattern[];

  // filtered out donation receivers
  readonly receiverFilters?: RegexPattern[];

  // bitmask of the donor types that are used in the country
  readonly usedDonorTypes?: DonorType[];
  // bitmask of the donation types that are used in the country
  readonly usedDonationTypes?: DonationType[];
}

// This is the config type that's available to the next app
export type CountryConfig = Omit<
  CountrySourceConfig,
  "donorFilters" | "receiverFilters"
> & {
  readonly years: string[];
};
