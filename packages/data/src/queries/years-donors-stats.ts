import type { Donation, ReceiverId } from "@donationwatch/core/types/donation";
import type { DonorInterestMap } from "@donationwatch/core/types/interests";

import type { InterestsSummary } from "./aggregate-interests";
import type { YearsDonorHighlights } from "./years-donor-highlights";

import { summarizeDonationInterests } from "./aggregate-interests";
import { summarizeYearsDonors } from "./years-donor-highlights";

/**
 * The stats behind the text of the years donors page. The pipeline stores them
 * per period for the server render; the client computes them again from the
 * loaded, filtered donations. Both sides call `computeYearsDonorsStats`.
 */
export interface YearsDonorsStats {
  /** Donor facts over the parties active in the years. */
  highlights: YearsDonorHighlights;
  /** Industry and lobby-group totals over every receiver, as the year files hold them. */
  interests?: InterestsSummary;
}

export const computeYearsDonorsStats = (
  // The donations of the years, every receiver
  donations: readonly Donation[],
  {
    years,
    parties,
    donorInterests,
  }: {
    years: readonly string[];
    // Ids of the parties active in the years
    parties: ReadonlySet<ReceiverId>;
    // Name-keyed; set only for countries with donor interests
    donorInterests?: DonorInterestMap;
  },
): YearsDonorsStats => ({
  highlights: summarizeYearsDonors(donations, years, parties),
  ...(donorInterests
    ? { interests: summarizeDonationInterests(donations, donorInterests) }
    : {}),
});
