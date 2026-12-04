import type { PartyYearStatsByYear } from "@donationwatch/data/loader/party-year-stats";

import { ClientDonationStackedYears } from "@/components/charts/client-donation-stacked-years";

import { donationStackedYearsPartySumsData } from "./donation-stacked-years-data";

export const DonationStackedYears = ({
  partyYearsSums,
}: {
  partyYearsSums: PartyYearStatsByYear;
}) => {
  const data = donationStackedYearsPartySumsData(partyYearsSums);

  return <ClientDonationStackedYears data={data} />;
};
