import { describe, expect, test } from "vitest";

import {
  hexWithAlpha,
  niceAxisTicks,
  resolvePartyColor,
} from "./chart-helpers";

describe("hexWithAlpha", () => {
  test("converts 6-digit and 3-digit hex colors to rgba", () => {
    expect(hexWithAlpha("#4338ca", 0.5)).toBe("rgba(67, 56, 202, 0.5)");
    expect(hexWithAlpha("#f0a", 0.25)).toBe("rgba(255, 0, 170, 0.25)");
    expect(hexWithAlpha("000000", 1)).toBe("rgba(0, 0, 0, 1)");
  });

  test("returns original string for invalid or partially non-hex inputs", () => {
    expect(hexWithAlpha("not-a-color", 0.5)).toBe("not-a-color");
    expect(hexWithAlpha("#12345", 0.5)).toBe("#12345");
    expect(hexWithAlpha("#zzzzzz", 0.5)).toBe("#zzzzzz");
    expect(hexWithAlpha("#12345z", 0.5)).toBe("#12345z");
  });
});

describe("resolvePartyColor", () => {
  test("returns given color unless undefined or placeholder magenta", () => {
    expect(resolvePartyColor("#1d4ed8")).toBe("#1d4ed8");
    const fallback = resolvePartyColor(undefined);
    expect(fallback).toBeTruthy();
    expect(resolvePartyColor("#FF00FF")).toBe(fallback);
    expect(resolvePartyColor("#ff00ff")).toBe(fallback);
  });
});

describe("niceAxisTicks", () => {
  test("returns [0, 1] fallback for non-positive max values", () => {
    expect(niceAxisTicks(0)).toEqual({ niceMax: 1, ticks: [0, 1] });
    expect(niceAxisTicks(-50)).toEqual({ niceMax: 1, ticks: [0, 1] });
  });

  test("rounds up to clean axis steps covering maxValue", () => {
    const res100 = niceAxisTicks(100, 4);
    expect(res100.niceMax).toBe(100);
    expect(res100.ticks).toEqual([0, 25, 50, 75, 100]);

    const res83 = niceAxisTicks(83, 4);
    expect(res83.niceMax).toBeGreaterThanOrEqual(83);
    expect(res83.ticks[0]).toBe(0);
    expect(res83.ticks.at(-1)).toBe(res83.niceMax);
  });

  test("returns ticks without floating-point noise", () => {
    expect(niceAxisTicks(0.3, 3).ticks).toEqual([0, 0.1, 0.2, 0.3]);
    expect(niceAxisTicks(70, 4).ticks).toEqual([0, 20, 40, 60, 80]);
  });
});
