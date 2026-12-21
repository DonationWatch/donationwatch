import { describe, expect, test } from "vitest";

import type { CountryElectionResults } from "../types/election-results";

import {
  computeDonationVsVoteShare,
  findElectionForYear,
  findElectionForYears,
  getPartyElectionResult,
  getPartyElectionResultsByYear,
} from "./election-results";

const SAMPLE: CountryElectionResults = {
  source: {
    name: "Die Bundeswahlleiterin",
    url: "https://www.bundeswahlleiterin.de/",
    ballot: "Second votes (Zweitstimmen)",
  },
  elections: [
    {
      date: "2021-09-26",
      year: "2021",
      type: "parliamentary",
      name: "Bundestagswahl 2021",
      totalVotes: 46_298_387,
      totalSeats: 735,
      results: {
        SPD: {
          votes: 11_901_558,
          voteShare: 25.7,
          seats: 206,
          inGovernment: true,
        },
        CDU: {
          votes: 8_774_920,
          voteShare: 19.0,
          seats: 152,
          inGovernment: false,
        },
      },
    },
    {
      date: "2025-02-23",
      year: "2025",
      type: "parliamentary",
      name: "Bundestagswahl 2025",
      totalVotes: 49_649_512,
      totalSeats: 630,
      results: {
        CDU: {
          votes: 11_196_374,
          voteShare: 22.6,
          seats: 164,
          inGovernment: true,
        },
        SPD: {
          votes: 8_149_124,
          voteShare: 16.4,
          seats: 120,
          inGovernment: true,
        },
        FDP: {
          votes: 2_148_757,
          voteShare: 4.3,
          seats: 0,
          inGovernment: false,
        },
      },
    },
  ],
};

describe("election-results utils", () => {
  test("findElectionForYear matches an election year or returns undefined", () => {
    expect(findElectionForYear(SAMPLE, "2025")?.name).toBe(
      "Bundestagswahl 2025",
    );
    expect(findElectionForYear(SAMPLE, "2024")).toBeUndefined();
    expect(findElectionForYear(undefined, "2025")).toBeUndefined();
  });

  test("findElectionForYears returns the latest matching election in a range", () => {
    expect(
      findElectionForYears(SAMPLE, ["2021", "2022", "2023", "2024", "2025"])
        ?.year,
    ).toBe("2025");
    expect(findElectionForYears(SAMPLE, ["2022", "2023", "2024"])).toBe(
      undefined,
    );
  });

  test("getPartyElectionResult and getPartyElectionResultsByYear look up party results", () => {
    const hit = getPartyElectionResult(SAMPLE, "2025", "FDP");
    expect(hit?.result.voteShare).toBe(4.3);
    expect(hit?.result.seats).toBe(0);
    expect(getPartyElectionResult(SAMPLE, "2021", "FDP")).toBeUndefined();

    const byYear = getPartyElectionResultsByYear(SAMPLE, "CDU");
    expect(Object.keys(byYear)).toEqual(["2021", "2025"]);
    expect(byYear["2025"].seats).toBe(164);
  });

  test("computeDonationVsVoteShare computes shares, per-vote amounts, and sorts by max share", () => {
    const election = SAMPLE.elections[1];
    const rows = computeDonationVsVoteShare(
      [
        ["CDU", { sum: 5_000_000, count: 50 }],
        ["FDP", { sum: 3_000_000, count: 30 }],
        ["SPD", { sum: 2_000_000, count: 20 }],
        ["UNKNOWN", { sum: 100_000, count: 1 }],
      ],
      10_000_000,
      election,
    );

    expect(rows.map((r) => r.partyId)).toEqual(["CDU", "FDP", "SPD"]);
    expect(rows[0].donationShare).toBeCloseTo(50);
    expect(rows[0].voteShare).toBe(22.6);
    expect(rows[0].amountPerVote).toBeCloseTo(5_000_000 / 11_196_374);
    expect(rows[1].donationShare).toBeCloseTo(30);
    expect(rows[1].seats).toBe(0);
  });
});
