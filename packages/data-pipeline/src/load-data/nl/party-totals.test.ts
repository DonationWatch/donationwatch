import { describe, expect, test } from "vitest";

import { findPartyTotalMismatches, readPartyTotals } from "./party-totals";

// the head of the 2026 spreadsheet, as converted to CSV
const SHEET_HEAD = [
  [
    "Overzicht giften van € 10.000 en hoger aan politieke partijen 2026",
    "",
    "",
  ],
  ["", "", ""],
  [
    "Politieke partij",
    "Giften van € 10.000 en hoger ontvangen?",
    "Totaalbedrag",
  ],
  ["D66", "Ja.", "646503,5"],
  ["PVV", "Nee.", "0"],
  ["Progressief Nederland", "Ja.", "634828,07"],
  ["Totaal", "", "1281331,57"],
  ["", "", ""],
  ["Toelichting op overzicht:", "", ""],
  ["Politieke partij", "Neveninstelling", "Totaal 2026"],
  ["D66", "", "10090"],
];

describe("readPartyTotals", () => {
  test("reads the total of each party from the summary table, without the grand total", () => {
    expect([...readPartyTotals(SHEET_HEAD)]).toEqual([
      ["D66", 646_503.5],
      ["PVV", 0],
      ["Progressief Nederland", 634_828.07],
    ]);
  });

  test("throws when the sheet has no summary table", () => {
    expect(() => readPartyTotals(SHEET_HEAD.slice(8))).toThrow(
      /sheet layout may have changed/,
    );
  });
});

describe("findPartyTotalMismatches", () => {
  const totals = new Map([
    ["D66", 646_503.5],
    ["PVV", 0],
  ]);

  test("finds nothing when the donations of each party add up to its total", () => {
    expect(
      findPartyTotalMismatches(totals, [
        { party: "D66", amount: 600_000 },
        { party: "D66 ", amount: 46_503.5 },
      ]),
    ).toEqual([]);
  });

  test("reports a party whose donations do not add up to its total", () => {
    expect(
      findPartyTotalMismatches(totals, [{ party: "D66", amount: 600_000 }]),
    ).toEqual([{ party: "D66", total: 646_503.5, extracted: 600_000 }]);
  });

  test("reports a party that has donations but no total", () => {
    expect(
      findPartyTotalMismatches(totals, [
        { party: "D66", amount: 646_503.5 },
        { party: "VVD", amount: 10_000 },
      ]),
    ).toEqual([{ party: "VVD", total: undefined, extracted: 10_000 }]);
  });
});
