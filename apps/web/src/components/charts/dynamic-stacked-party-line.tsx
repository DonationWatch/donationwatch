import type { PartyYearStatsByYear } from "@donationwatch/data/loader/party-year-stats";

import {
  AbsoluteMultiplePartySumsGradient,
  StackedPartyDonations,
} from "./stacked-party-line";
import { partyYearsSumsToStackedConfig } from "./stacked-party-line-config";

export const DynamicStackedPartyDonations = ({
  years,
  partyYearsSums,
  direction,
}: {
  years: string[];
  partyYearsSums: PartyYearStatsByYear;
  direction?: "horizontal" | "vertical";
}) => {
  const data = partyYearsSumsToStackedConfig(years, partyYearsSums);
  return <StackedPartyDonations data={data} direction={direction} />;
};

export const DynamicAbsoluteMultiplePartySumsGradient = ({
  years,
  partyYearsSums,
}: {
  years: string[];
  partyYearsSums: PartyYearStatsByYear;
}) => {
  const data = partyYearsSumsToStackedConfig(years, partyYearsSums);
  return <AbsoluteMultiplePartySumsGradient data={data} />;
};
