import { TrackedCountry } from "@donationwatch/core/types/country";
import { COUNTRY_CONFIG } from "@donationwatch/core/utils/country-config";
import { sumBy } from "@donationwatch/core/utils/math";
import { describe, expect, test } from "vitest";

import { UK_ELECTION_RESULTS } from "./election-results";
import { UkLoader } from "./uk-loader";

describe("UK_ELECTION_RESULTS", () => {
  const loader = new UkLoader();
  const knownPartyIds = new Set<string>(
    Object.values(loader.parties).map((party) => party.code),
  );
  const markerDates = new Set(
    COUNTRY_CONFIG[TrackedCountry.unitedkingdom].markers.dates,
  );

  test("every party key maps to a known UkLoader party code", () => {
    for (const election of UK_ELECTION_RESULTS.elections) {
      for (const partyId of Object.keys(election.results)) {
        expect(knownPartyIds.has(partyId), `${election.year}: ${partyId}`).toBe(
          true,
        );
      }
    }
  });

  test("every election date matches unitedkingdom markers.dates", () => {
    for (const election of UK_ELECTION_RESULTS.elections) {
      expect(markerDates.has(election.date), election.date).toBe(true);
      expect(election.date.startsWith(election.year)).toBe(true);
    }
  });

  test("party seats add up to the House of Commons minus the Speaker and independent MPs", () => {
    // 650 seats minus the Speaker and the independent MPs elected that year.
    const expectedPartySeats: Record<string, number> = {
      "2010": 648,
      "2015": 648,
      "2017": 648,
      "2019": 649,
      "2024": 643,
    };
    for (const election of UK_ELECTION_RESULTS.elections) {
      const seatSum = sumBy(
        Object.values(election.results),
        (result) => result.seats ?? 0,
      );
      expect(election.totalSeats, election.year).toBe(650);
      expect(seatSum, election.year).toBe(expectedPartySeats[election.year]);
    }
  });

  test("party votes stay within the total valid votes and cover at least 95% of them", () => {
    for (const election of UK_ELECTION_RESULTS.elections) {
      const totalVotes = election.totalVotes ?? 0;
      const voteSum = sumBy(
        Object.values(election.results),
        (result) => result.votes ?? 0,
      );
      expect(voteSum, election.year).toBeLessThanOrEqual(totalVotes);
      expect(voteSum, election.year).toBeGreaterThanOrEqual(totalVotes * 0.95);
    }
  });
});
