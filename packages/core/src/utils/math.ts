import type { Donation } from "../types/donation";
import type { PartyYearStatsByYear } from "../types/party-stats";

import { DonationField } from "../types/donation";
import { PartyStatField } from "../types/party-stats";

export const numbersSum = (numbers: readonly number[]): number =>
  numbers.reduce((sum, value) => sum + value, 0);

/** Sums `fn(item, index)` over `items`. */
export const sumBy = <T>(
  items: readonly T[],
  fn: (item: T, index: number) => number,
): number => {
  let sum = 0;
  items.forEach((item, index) => {
    sum += fn(item, index);
  });
  return sum;
};

/** The total amount of `donations`. */
export const sumDonationAmounts = (
  donations: readonly Pick<Donation, DonationField.Amount>[],
): number => sumBy(donations, (donation) => donation[DonationField.Amount]);

export const numbersMedian = (numbers: number[]): number => {
  if (numbers.length === 0) return 0;

  const mid = Math.floor(numbers.length / 2);
  const nums = numbers.toSorted((a, b) => a - b);

  return numbers.length % 2 !== 0 ? nums[mid] : (nums[mid - 1] + nums[mid]) / 2;
};

export const numbersAvg = (
  numbers: number[],
  length: number = numbers.length,
): number => {
  if (length === 0) return 0;

  return numbersSum(numbers) / length;
};

export const sumPartySums = (sums: PartyYearStatsByYear) => {
  let sum = 0;

  Object.values(sums ?? {}).forEach((yearSums) => {
    Object.values(yearSums).forEach((partySums) => {
      sum += partySums[PartyStatField.Sum];
    });
  });

  return sum;
};
