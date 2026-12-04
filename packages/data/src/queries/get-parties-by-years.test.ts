import type { ReceiverId } from "@donationwatch/core/types/donation";
import type { Party } from "@donationwatch/core/types/party";

import { PartyField } from "@donationwatch/core/types/party";
import { describe, expect, test } from "vitest";

import { getPartiesByYears } from "./get-parties-by-years";

const makeParty = (id: string, years: [string, string]): Party => ({
  [PartyField.Id]: id as ReceiverId,
  [PartyField.Name]: id,
  [PartyField.Short]: id,
  [PartyField.Sum]: 100,
  [PartyField.Color]: "#000000",
  [PartyField.Years]: years,
});

describe("getPartiesByYears", () => {
  const parties = [
    makeParty("LEGACY", ["2010", "2015"]),
    makeParty("CONTINUOUS", ["2010", "2025"]),
    makeParty("RECENT", ["2022", "2025"]),
  ];

  test("includes parties whose active [from, to] range overlaps any requested year", () => {
    expect(
      getPartiesByYears(["2015"], parties).map((p) => p[PartyField.Id]),
    ).toEqual(["LEGACY", "CONTINUOUS"]);

    expect(
      getPartiesByYears(["2022"], parties).map((p) => p[PartyField.Id]),
    ).toEqual(["CONTINUOUS", "RECENT"]);
  });

  test("returns union of matching parties across multiple requested years", () => {
    expect(
      getPartiesByYears(["2012", "2024"], parties).map((p) => p[PartyField.Id]),
    ).toEqual(["LEGACY", "CONTINUOUS", "RECENT"]);
  });

  test("returns empty array when no party overlaps the requested years", () => {
    expect(getPartiesByYears(["2005", "2008"], parties)).toEqual([]);
    expect(getPartiesByYears([], parties)).toEqual([]);
  });
});
