import { describe, expect, it } from "vitest";

import {
  findDroppedPlurals,
  findMissingCategories,
} from "./find-missing-plural-categories.ts";

describe("findMissingCategories", () => {
  it("flags a Czech plural without the few form", () => {
    expect(
      findMissingCategories(
        { lead: { count: "{count, plural, one {# dar} other {# darů}}" } },
        "cs",
      ),
    ).toEqual([{ key: "lead.count", argument: "count", missing: ["few"] }]);
  });

  it("looks inside select branches and nested plurals", () => {
    expect(
      findMissingCategories(
        {
          lead: "{partial, select, true {{count, plural, one {# ziedojums} other {# ziedojumi}}} other {{count, plural, zero {# ziedojumu} one {# ziedojums} other {{total, plural, one {#} other {#}}}}}}",
        },
        "lv",
      ),
    ).toEqual([
      { key: "lead", argument: "count", missing: ["zero"] },
      { key: "lead", argument: "total", missing: ["zero"] },
    ]);
  });

  it("does not ask French for many, which only millions select", () => {
    expect(
      findMissingCategories(
        { lead: "{count, plural, one {# don} other {# dons}}" },
        "fr",
      ),
    ).toEqual([]);
  });

  it("requires fractional categories only for configured decimal selectors", () => {
    expect(
      findMissingCategories(
        {
          donors: {
            histogram: {
              p1: "{max, plural, one {{formattedMax} strana} few {{formattedMax} strany} other {{formattedMax} stran}} / {mean, plural, one {{formattedMean} strana} few {{formattedMean} strany} other {{formattedMean} stran}}",
            },
          },
        },
        "cs",
      ),
    ).toEqual([
      { key: "donors.histogram.p1", argument: "mean", missing: ["many"] },
    ]);
  });
});

describe("findDroppedPlurals", () => {
  it("flags a locale message that drops a plural present in the source", () => {
    expect(
      findDroppedPlurals(
        {
          lead: "{count, plural, one {{formattedCount} donor} other {{formattedCount} donors}}",
        },
        { lead: "{formattedCount} Spender" },
      ),
    ).toEqual([{ key: "lead", argument: "count" }]);
  });

  it("passes when the locale keeps the plural on the same selector", () => {
    expect(
      findDroppedPlurals(
        {
          lead: "{partial, select, true {{count, plural, one {{formattedCount} donor} other {{formattedCount} donors}}} other {none}}",
        },
        {
          lead: "{partial, select, true {{count, plural, one {{formattedCount} Spender} other {{formattedCount} Spender}}} other {keine}}",
        },
      ),
    ).toEqual([]);
  });
});
