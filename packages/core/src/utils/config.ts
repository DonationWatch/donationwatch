import { TrackedCountry } from "../types/country";

export const IS_PROD = process.env.NODE_ENV === "production";
export const IS_TEST = process.env.NODE_ENV === "test";

export const PROD_URL = "https://donation.watch";

// The dev server's origin. The Playwright tests run their own server on
// another port and announce it with NEXT_PUBLIC_DEV_PORT.
const DEV_URL = `http://localhost:${process.env.NEXT_PUBLIC_DEV_PORT ?? "3000"}`;

export const BASE_URL = IS_PROD || IS_TEST ? PROD_URL : DEV_URL;

export const THUMBNAIL_PREFIX =
  IS_PROD || IS_TEST ? "https://thumb.donation.watch" : DEV_URL;

export const TWITTER_SITE = "@donation_watch";

export const MOST_RECENT_HISTORY_SIZE = 4;
export const BIGGEST_DONATIONS_COUNT = 4;

export const SITE_NAME = "DonationWatch";

/** The site accent color (`--color-primary-800`), e.g. for page gradients. */
export const BRAND_COLOR = "#3730a3";
export const CONTACT_MAIL = "contact@donation.watch";
export const ENTERPRISE_MAIL = "enterprise@donation.watch";

export const IMPRINT = ``;

export const QUERY_PARAM_BUILD_TS = "t";

export const BSKY_URL = "https://bsky.app/profile/donation.watch";
export const TWITTER_URL = "https://x.com/donation_watch";
export const GITHUB_ORG = "https://github.com/DonationWatch";
export const GITHUB_URL = `${GITHUB_ORG}/donationwatch`;
export const BMAC_URL = "https://buymeacoffee.com/donation.watch";

export const DEFAULT_COUNTRY = TrackedCountry.germany;

export const SIDENAV_YEARS_VISIBLE = 3;
export const SIDENAV_PARTIES_VISIBLE = 5;
export const SIDENAV_PERSISTENCE_KEY = "sidebar-open";

// Special keywords for donor names that should be treated specially
// Should use Unicode Private Use Area (PUA)

// donor was redacted by upstream
export const REDACTED_DONOR_KEYWORD = "\uE000";
// donor was anonymized by us due to request
export const ANONYMIZED_DONOR_KEYWORD = "\uE001";
// donor to party in year (used for countries that have no individual donors but years, e.g. FR)
export const DONOR_TO_PARTY_BY_YEAR = "\uE002";

export const DATA_LICENSE = "CC BY 4.0";
export const DATA_LICENSE_URL = "https://creativecommons.org/licenses/by/4.0/";
// for countries whose source licence is share-alike, see `utils/source-terms.ts`
export const DATA_LICENSE_SHARE_ALIKE = "CC BY-SA 4.0";
export const DATA_LICENSE_SHARE_ALIKE_URL =
  "https://creativecommons.org/licenses/by-sa/4.0/";

export const LLMS_URL = `${PROD_URL}/llms.txt`;
export const OPENAPI_URL = `${PROD_URL}/schema/openapi.json`;
export const DISCOVERY_INDEX_URL = `${PROD_URL}/data/index.json`;
export const API_CATALOG_URL = `${PROD_URL}/.well-known/api-catalog`;

export const TURNSTILE_PUBLIC_KEY = "0x4AAAAAADRM9xYdQb8lUoE-";

// If the last donation for a country is older than this, show indicator to avoid confusion.
export const OLD_DATA_MONTHS_THRESHOLD = 6;

// Cache/static params settings
export const CACHED_LAST_YEARS = 1;
export const CACHED_LAST_LEGISLATIVE_YEARS = 1;
export const CACHED_PARTIES_COUNT = 5;

// How many top donors are visible on the country home page
export const TOP_DONORS_TO_SHOW = 8;

// How many top donations are visible on the root page
export const GLOBAL_BIGGEST_DONATIONS_COUNT = 10;
export const GLOBAL_BIGGEST_DONORS_COUNT = 10;

// Shared fake-data fixture donor names used by generators and tests
export const DONOR_WITH_WIKIPEDIA_ARTICLE = "Fake Donor With Wikipedia Article";
export const DONOR_WITH_UBOs = "Fake Donor With UBOs";
export const DONOR_WITH_REL_A = "Fake Donor With Relation A";
export const DONOR_WITH_REL_B = "Fake Donor With Relation B";
