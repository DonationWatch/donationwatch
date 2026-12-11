"use client";

import type { Party } from "@donationwatch/core/types/party";

import { PartyField } from "@donationwatch/core/types/party";

import { useRouteDonationsContext } from "@/components/donations/route-donations-context";
import { DonationHistoryTable } from "@/components/table/donation-history-table";

interface PartyChangesTableProps {
  party: Party;
  title: string;
  tocTitle: string;
  description: string;
}

export const PartyChangesTable = ({
  party,
  title,
  tocTitle,
  description,
}: PartyChangesTableProps) => {
  const {
    state: { donations },
  } = useRouteDonationsContext();

  return (
    <DonationHistoryTable
      partiesIds={[party[PartyField.Id]]}
      donations={donations}
      title={title}
      tocTitle={tocTitle}
      description={description}
      titleId={"sec-party-changes"}
    />
  );
};
