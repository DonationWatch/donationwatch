"use client";

import { PartyField } from "@donationwatch/core/types/party";
import { formatCountryCurrency } from "@donationwatch/core/utils/formatter";

import { AbsoluteMultipleColorsGradient } from "@/components/absolute-multiple-colors-gradient";
import { StackedColorSegments } from "@/components/charts/stacked-color-segments";
import {
  usePartiesMap,
  useRequiredCountryConfig,
} from "@/components/providers/country-provider";
import { useBrowserBasedLocale } from "@/hooks/use-browser-based-locale";

import type { StackedPartiesConfig } from "./stacked-party-line-config";

export const StackedPartyDonations = ({
  data,
  direction = "horizontal",
}: {
  data: StackedPartiesConfig;
  direction?: "horizontal" | "vertical";
}) => {
  const browserBasedLocale = useBrowserBasedLocale();
  const country = useRequiredCountryConfig();
  const partiesMap = usePartiesMap();

  const { sum, sums } = data;

  if (!sum || sums.length === 0) return null;

  const totalTitle = sums
    .map(
      ([party, amount]) =>
        `${partiesMap[party][PartyField.Short]}: ${formatCountryCurrency(browserBasedLocale, amount, country)}`,
    )
    .join("\n");

  return (
    <StackedColorSegments
      direction={direction}
      title={totalTitle}
      segments={sums.map(([party, amount]) => ({
        id: party,
        color: partiesMap[party][PartyField.Color],
        value: amount,
      }))}
    />
  );
};

export const AbsoluteMultiplePartySumsGradient = ({
  data,
}: {
  data: StackedPartiesConfig;
}) => {
  const partiesMap = usePartiesMap();

  const { sum, sums } = data;

  if (!sum || sums.length === 0) return null;

  return (
    <AbsoluteMultipleColorsGradient
      colors={sums.map(([party, data]) => ({
        color: partiesMap[party][PartyField.Color],
        width: Number(((data / sum) * 100).toFixed(2)),
      }))}
    />
  );
};
