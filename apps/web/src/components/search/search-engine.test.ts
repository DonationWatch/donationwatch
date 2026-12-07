import type { ReceiverId } from "@donationwatch/core/types/donation";
import type { Party } from "@donationwatch/core/types/party";

import { PartyField } from "@donationwatch/core/types/party";
import { normalizeSearch } from "@donationwatch/core/utils/string";
import { describe, expect, it } from "vitest";

import type { SearchGroup } from "./search-engine";

import {
  buildSearchGroups,
  getSelectedItem,
  INITIAL_SEARCH_CURSOR,
  MAX_DONOR_RESULTS,
  moveCursorNext,
  moveCursorPrevious,
} from "./search-engine";

const makeParty = (id: string, longName: string, shortName = ""): Party => ({
  [PartyField.Id]: id as ReceiverId,
  [PartyField.Name]: longName,
  [PartyField.Short]: shortName,
  [PartyField.Sum]: 0,
  [PartyField.Color]: "#000000",
  [PartyField.Years]: ["2021", "2024"],
});

const LABELS = {
  parties: "Parties",
  years: "Years",
  legislativeYears: "Legislative Years",
  donors: "Donors",
};

describe("buildSearchGroups", () => {
  const parties = [
    makeParty("cdu", "Christlich Demokratische Union", "CDU"),
    makeParty("gruene", "Bündnis 90/Die Grünen", "Grüne"),
    makeParty("spd", "Sozialdemokratische Partei Deutschlands", "SPD"),
  ];
  const years = ["2021", "2022", "2023", "2024"];
  const legislativeYears = [
    ["2017", "2018", "2019", "2020"],
    ["2021", "2022", "2023", "2024"],
  ];
  const donors: [string, string][] = Array.from({ length: 20 }, (_, idx) => {
    const name = idx === 0 ? "Müller & Söhne GmbH" : `Donor ${idx + 1}`;
    return [name, normalizeSearch(name)];
  });

  it("returns all groups with reversed years and capped donors when query is empty", () => {
    const groups = buildSearchGroups({
      query: "",
      parties,
      years,
      legislativeYears,
      donors,
      includeDonors: true,
      labels: LABELS,
    });

    expect(groups.map((g) => g.id)).toEqual([
      "parties",
      "year",
      "legislative-years",
      "donors",
    ]);
    expect(groups[0].items.map((item) => item.id)).toEqual([
      "cdu",
      "gruene",
      "spd",
    ]);
    expect(groups[1].items.map((item) => item.id)).toEqual([
      "2024",
      "2023",
      "2022",
      "2021",
    ]);
    expect(groups[2].items.map((item) => item.id)).toEqual([
      "2017-2020",
      "2021-2024",
    ]);
    expect(groups[3].items).toHaveLength(MAX_DONOR_RESULTS);
  });

  it("filters parties, donors, years, and legislative years with normalized search", () => {
    const partyMatch = buildSearchGroups({
      query: "bündnis 90",
      parties,
      years,
      legislativeYears,
      donors,
      includeDonors: true,
      labels: LABELS,
    });
    expect(partyMatch[0].items.map((i) => i.id)).toEqual(["gruene"]);
    expect(partyMatch[1].items).toEqual([]);

    const donorMatch = buildSearchGroups({
      query: "muller sohne",
      parties,
      years,
      legislativeYears,
      donors,
      includeDonors: true,
      labels: LABELS,
    });
    expect(donorMatch[3].items.map((i) => i.id)).toEqual([
      "Müller & Söhne GmbH",
    ]);

    const yearMatch = buildSearchGroups({
      query: "2023",
      parties,
      years,
      legislativeYears,
      donors,
      includeDonors: true,
      labels: LABELS,
    });
    expect(yearMatch[1].items.map((i) => i.id)).toEqual(["2023"]);
    expect(yearMatch[2].items.map((i) => i.id)).toEqual(["2021-2024"]);
  });

  it("omits the donors group when includeDonors is false", () => {
    const groups = buildSearchGroups({
      query: "",
      parties,
      years,
      legislativeYears,
      donors,
      includeDonors: false,
      labels: LABELS,
    });

    expect(groups.map((g) => g.id)).toEqual([
      "parties",
      "year",
      "legislative-years",
    ]);
  });
});

describe("2D keyboard cursor navigation", () => {
  const groups: SearchGroup<string>[] = [
    { id: "g0", title: "Empty Leading", items: [] },
    { id: "g1", title: "Parties", items: ["cdu", "spd"] },
    { id: "g2", title: "Empty Middle", items: [] },
    { id: "g3", title: "Years", items: ["2024"] },
  ];

  it("returns undefined for initial cursor or empty results without throwing", () => {
    expect(getSelectedItem(groups, INITIAL_SEARCH_CURSOR)).toBeUndefined();
    expect(getSelectedItem([], INITIAL_SEARCH_CURSOR)).toBeUndefined();
    expect(
      getSelectedItem([{ id: "empty", title: "Empty", items: [] }], {
        groupIdx: 0,
        itemIdx: 0,
      }),
    ).toBeUndefined();
  });

  it("steps forward across groups, skipping empty groups, and clamps at end", () => {
    let cursor = INITIAL_SEARCH_CURSOR;

    cursor = moveCursorNext(groups, cursor);
    expect(cursor).toEqual({ groupIdx: 1, itemIdx: 0 });
    expect(getSelectedItem(groups, cursor)).toBe("cdu");

    cursor = moveCursorNext(groups, cursor);
    expect(cursor).toEqual({ groupIdx: 1, itemIdx: 1 });
    expect(getSelectedItem(groups, cursor)).toBe("spd");

    cursor = moveCursorNext(groups, cursor);
    expect(cursor).toEqual({ groupIdx: 3, itemIdx: 0 });
    expect(getSelectedItem(groups, cursor)).toBe("2024");

    // Clamps at last item
    cursor = moveCursorNext(groups, cursor);
    expect(cursor).toEqual({ groupIdx: 3, itemIdx: 0 });
  });

  it("steps backward across groups, skipping empty groups, and clamps at start", () => {
    let cursor = { groupIdx: 3, itemIdx: 0 };

    cursor = moveCursorPrevious(groups, cursor);
    expect(cursor).toEqual({ groupIdx: 1, itemIdx: 1 });
    expect(getSelectedItem(groups, cursor)).toBe("spd");

    cursor = moveCursorPrevious(groups, cursor);
    expect(cursor).toEqual({ groupIdx: 1, itemIdx: 0 });
    expect(getSelectedItem(groups, cursor)).toBe("cdu");

    // Clamps at first non-empty item
    cursor = moveCursorPrevious(groups, cursor);
    expect(cursor).toEqual({ groupIdx: 1, itemIdx: 0 });
  });

  it("is a safe no-op when pressing up from initial cursor or when all groups are empty", () => {
    expect(moveCursorPrevious(groups, INITIAL_SEARCH_CURSOR)).toEqual(
      INITIAL_SEARCH_CURSOR,
    );

    const allEmpty: SearchGroup<string>[] = [
      { id: "a", title: "A", items: [] },
      { id: "b", title: "B", items: [] },
    ];
    expect(moveCursorNext(allEmpty, INITIAL_SEARCH_CURSOR)).toEqual(
      INITIAL_SEARCH_CURSOR,
    );
    expect(moveCursorPrevious(allEmpty, INITIAL_SEARCH_CURSOR)).toEqual(
      INITIAL_SEARCH_CURSOR,
    );
    expect(moveCursorNext([], INITIAL_SEARCH_CURSOR)).toEqual(
      INITIAL_SEARCH_CURSOR,
    );
    expect(moveCursorPrevious([], INITIAL_SEARCH_CURSOR)).toEqual(
      INITIAL_SEARCH_CURSOR,
    );
  });
});
