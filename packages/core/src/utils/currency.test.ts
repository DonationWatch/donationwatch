import { expect, test } from "vitest";

import {
  convertToEur,
  CURRENCY_RATES_DATE,
  CURRENCY_TO_EUR_RATES,
  getCurrencyRatesSummary,
} from "./currency";

test("convertToEur converts currencies using defined rates", () => {
  expect(convertToEur(100, "EUR")).toBe(100);
  expect(convertToEur(100, "GBP")).toBeCloseTo(116.83);
  expect(convertToEur(1000, "CZK")).toBeCloseTo(41.162);
  expect(convertToEur(100, "AUD")).toBeCloseTo(61.721);
});

test("CURRENCY_RATES_DATE and summary are defined", () => {
  expect(CURRENCY_RATES_DATE).toBe("2026-09-15");
  expect(getCurrencyRatesSummary()).toContain("2026-09-15");
  expect(getCurrencyRatesSummary()).toContain("GBP");
});

test("CURRENCY_TO_EUR_RATES contains rates for all currencies", () => {
  expect(CURRENCY_TO_EUR_RATES.EUR).toBe(1);
  expect(CURRENCY_TO_EUR_RATES.GBP).toBeGreaterThan(1);
  expect(CURRENCY_TO_EUR_RATES.CHF).toBeGreaterThan(1);
  expect(CURRENCY_TO_EUR_RATES.AUD).toBeGreaterThan(0);
});
