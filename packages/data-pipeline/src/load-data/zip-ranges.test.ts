import { describe, expect, test } from "vitest";

import { findZipRegion } from "./zip-ranges";

const ranges = [
  { from: 1001, till: 1936, region: "SN" },
  { from: 7919, till: 7919, region: "TH" },
];

describe("findZipRegion", () => {
  test.each([
    ["01001", "SN"],
    ["1500", "SN"],
    ["01936", "SN"],
    ["07919", "TH"],
  ])("maps %s to %s, range ends included", (zip, region) => {
    expect(findZipRegion(ranges, zip)).toBe(region);
  });

  test("throws for a zip outside every range", () => {
    expect(() => findZipRegion(ranges, "01000")).toThrow(
      "Unable to map zipcode: 01000",
    );
  });
});
