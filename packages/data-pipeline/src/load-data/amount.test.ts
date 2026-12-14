import { describe, expect, test } from "vitest";

import { parseLocaleAmount } from "./amount";

describe("parseLocaleAmount", () => {
  test.each([
    ["1.234.567,89", 1234567.89],
    ["1.000", 1000],
    ["3683,33", 3683.33],
    ["1 000 000,00", 1000000],
    ["1 000,5", 1000.5],
    [" 50000 ", 50000],
  ])("parses comma-decimal %j", (input, expected) => {
    expect(parseLocaleAmount(input, { decimal: "," })).toBe(expected);
  });

  test.each([
    ["1,234,567.89", 1234567.89],
    ["1,000", 1000],
    ["12.5", 12.5],
    ["1'000.50", 1000.5],
  ])("parses dot-decimal %j", (input, expected) => {
    expect(parseLocaleAmount(input, { decimal: "." })).toBe(expected);
  });

  test("returns NaN for text without a number", () => {
    expect(parseLocaleAmount("n/a", { decimal: "," })).toBeNaN();
  });
});
