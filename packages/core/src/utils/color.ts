import type { DonationType } from "../types/donation";
import type { DonorType } from "../types/donor";

import {
  interestColorFor,
  policyInterestColor,
} from "./interests/interest-colors";

const chartColors = [
  "#5070dd",
  "#b6d634",
  "#505372",
  "#ff994d",
  "#0ca8df",
  "#ffd10a",
  "#fb628b",
  "#785db0",
  "#3fbe95",
];

// wrapped returning chart colors
export const chartColorFor = (idx: number) =>
  chartColors[idx % chartColors.length];

export const donorTypeColor = (donorType: DonorType) =>
  chartColorFor(donorType);

/**
 * Colors for donor types shown side by side in one chart. Each type keeps its
 * usual color (as in the treemap) unless an earlier type in the list already
 * has it: the palette wraps, so e.g. "Other" and "Limited Liability
 * Partnership" share one. A clash takes the first palette color still free.
 */
export const donorTypeColors = (
  donorTypes: DonorType[],
): Map<DonorType, string> => {
  const colors = new Map<DonorType, string>();
  const used = new Set<string>();
  for (const donorType of donorTypes) {
    let color = donorTypeColor(donorType);
    if (used.has(color)) {
      color = chartColors.find((c) => !used.has(c)) ?? color;
    }
    colors.set(donorType, color);
    used.add(color);
  }
  return colors;
};

export const donationTypeColor = (donationType: DonationType) =>
  chartColorFor(donationType);

export { interestColorFor, policyInterestColor };
