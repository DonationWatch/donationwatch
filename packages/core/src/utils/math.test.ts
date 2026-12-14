import { describe, expect, test } from "vitest";

import type { Donation } from "../types/donation";

import { DonationField } from "../types/donation";
import {
  numbersAvg,
  numbersMedian,
  numbersSum,
  sumBy,
  sumDonationAmounts,
} from "./math";

type NumbersTest = [number[], number];

test("numbersSum", () => {
  (
    [
      [[1, 2, 3, 4], 10],
      [[], 0],
      [[0], 0],
    ] as NumbersTest[]
  ).forEach(([given, expected]) => {
    expect(numbersSum(given)).toEqual(expected);
  });
});

test("numbersAvg", () => {
  (
    [
      [[1, 2, 3, 4], 2.5],
      [[], 0],
      [[0], 0],
    ] as NumbersTest[]
  ).forEach(([given, expected]) => {
    expect(numbersAvg(given)).toEqual(expected);
  });
});

test("numbersMedian", () => {
  (
    [
      [[1, 2, 3, 4], 2.5],
      [[1, 2, 3], 2],
      [[], 0],
      [[0], 0],
    ] as NumbersTest[]
  ).forEach(([given, expected]) => {
    expect(numbersMedian(given)).toEqual(expected);
  });
});

describe("sumBy", () => {
  test("sums the value picked from each item", () => {
    expect(sumBy([{ sum: 2 }, { sum: 3.5 }], (item) => item.sum)).toBe(5.5);
  });

  test("passes the index for weighted sums", () => {
    expect(sumBy([1, 1, 1], (value, index) => value * (index + 1))).toBe(6);
  });

  test("returns 0 for no items", () => {
    expect(sumBy([], () => 1)).toBe(0);
  });
});

describe("sumDonationAmounts", () => {
  test("sums the amounts of donations", () => {
    const donations = [
      { [DonationField.Amount]: 1000 },
      { [DonationField.Amount]: 250.5 },
    ] as Donation[];
    expect(sumDonationAmounts(donations)).toBe(1250.5);
  });

  test("returns 0 for no donations", () => {
    expect(sumDonationAmounts([])).toBe(0);
  });
});
