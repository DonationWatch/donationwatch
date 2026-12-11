import { describe, expect, it } from "vitest";

import { findBareCounts } from "./find-bare-counts.ts";

describe("findBareCounts", () => {
  it("flags a number argument directly before a countable noun", () => {
    expect(
      findBareCounts({ page: { description: "From {count} donations." } }),
    ).toEqual([
      { key: "page.description", argument: "count", noun: "donations" },
    ]);
  });

  it("skips adjectives between the number and the noun", () => {
    expect(
      findBareCounts({
        top: "The {count} largest named donors gave to {parties} different parties.",
      }),
    ).toEqual([
      { key: "top", argument: "count", noun: "donors" },
      { key: "top", argument: "parties", noun: "parties" },
    ]);
  });

  it("accepts arguments that hold a name, not a number", () => {
    expect(
      findBareCounts({
        view: "{party} party page",
        title: "{year} donors to {party}",
        changes: "{party} donations by year",
      }),
    ).toEqual([]);
  });

  it("accepts a number before a word that is not a countable noun", () => {
    expect(findBareCounts({ lead: "{sum} from {count} in total" })).toEqual([]);
  });

  it("accepts a number inside a plural block", () => {
    expect(
      findBareCounts({
        lead: "From {count, plural, one {{formattedCount} donation} other {{formattedCount} donations}}.",
      }),
    ).toEqual([]);
  });

  it("flags a number inside a plural that selects on a different number", () => {
    expect(
      findBareCounts({
        half: "{half, plural, one {{formattedHalf} of {formattedTotal} donors gave.} other {{formattedHalf} of {formattedTotal} donors gave.}}",
      }),
    ).toEqual([
      { key: "half", argument: "formattedTotal", noun: "donors" },
      { key: "half", argument: "formattedTotal", noun: "donors" },
    ]);
  });

  it("flags # before a noun, which formats with the route locale", () => {
    expect(
      findBareCounts({
        checks: "{count, plural, one {# check} other {# checks}}",
      }),
    ).toEqual([
      { key: "checks", argument: "#", noun: "check" },
      { key: "checks", argument: "#", noun: "checks" },
    ]);
  });

  it("looks inside select branches and tags", () => {
    expect(
      findBareCounts({
        lead: "{partial, select, true {So far <b>{donors} donors</b>.} other {{count} donations.}}",
      }),
    ).toEqual([
      { key: "lead", argument: "donors", noun: "donors" },
      { key: "lead", argument: "count", noun: "donations" },
    ]);
  });
});
