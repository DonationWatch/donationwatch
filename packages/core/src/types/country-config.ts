import type { NonEmptyArray } from "../utils/array";
import type { LambertConformalConicParams } from "../utils/map";
import type { IsoDate, RegexPattern } from "./brand";
import type { Currency, TrackedCountry, TrackedCountryCode } from "./country";
import type { DonationType } from "./donation";
import type { DonorType } from "./donor";

// How far the source's terms let its records be reused:
// - open: no conditions (CC0, public domain, or reuse free by law)
// - attribution: free reuse if the source's credit line is kept
// - share-alike: adaptations must keep the source's licence, so our records
//   for the country cannot be CC BY 4.0
// - restricted: the source limits reuse (e.g. commercial use) or the data is
//   used with its permission, so our licence covers only our own contribution
// - unverified: the source publishes no terms we could confirm
export type SourceReuse =
  | "open"
  | "attribution"
  | "share-alike"
  | "restricted"
  | "unverified";

// The terms the official source publishes its data under.
export interface SourceTerms {
  readonly reuse: SourceReuse;
  // licence or legal basis, with the page that states it where one exists
  readonly terms?: { readonly name: string; readonly url?: string };
  // credit line in the wording the source requires (or, without a
  // requirement, a plain source credit)
  readonly attribution?: string;
  // appended to `attribution` where the source asks for the date of the data,
  // `{date}` is the ISO date of our last data update
  readonly attributionDate?: string;
}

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
  // its licence and required credit line are in `utils/source-terms.ts`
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
