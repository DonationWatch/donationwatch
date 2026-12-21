import { TrackedCountry } from "@donationwatch/core/types/country";
import { COUNTRY_CONFIG } from "@donationwatch/core/utils/country-config";
import { sumBy } from "@donationwatch/core/utils/math";
import { describe, expect, test } from "vitest";

import { DeLoader } from "./de-loader";
import { GERMAN_ELECTION_RESULTS } from "./election-results";

describe("GERMAN_ELECTION_RESULTS", () => {
  const loader = new DeLoader();
  const knownPartyIds = new Set<string>(
    Object.values(loader.parties).map((party) => party.code),
  );
  const markerDates = new Set(
    COUNTRY_CONFIG[TrackedCountry.germany].markers.dates,
  );

  test("every party key maps to a known DeLoader party code", () => {
    for (const election of GERMAN_ELECTION_RESULTS.elections) {
      for (const partyId of Object.keys(election.results)) {
        expect(knownPartyIds.has(partyId), `${election.year}: ${partyId}`).toBe(
          true,
        );
      }
    }
  });

  test("every election date matches germany markers.dates and seat totals sum cleanly", () => {
    for (const election of GERMAN_ELECTION_RESULTS.elections) {
      expect(markerDates.has(election.date), election.date).toBe(true);
      expect(election.date.startsWith(election.year)).toBe(true);
      if (election.totalSeats !== undefined) {
        const seatSum = sumBy(
          Object.values(election.results),
          (r) => r.seats ?? 0,
        );
        expect(seatSum, election.year).toBe(election.totalSeats);
      }
    }
  });
});
