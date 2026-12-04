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

export const donationTypeColor = (donationType: DonationType) =>
  chartColorFor(donationType);

export { interestColorFor, policyInterestColor };
