"use client";

import type { Party } from "@donationwatch/core/types/party";

import { DonationPartyOrigin } from "@/components/donations/donation-origin";
import { RouteDonationsBoundary } from "@/components/donations/route-donations-boundary";
import { usePartyRouteDonations } from "@/hooks/use-route-donations";

interface PartyOriginClientPageProps {
  party: Party;
  years: string[];
}

export const PartyOriginClientPage = ({
  party,
  years,
}: PartyOriginClientPageProps) => {
  const { donations, activeYears, status, resetFilters } =
    usePartyRouteDonations(party, years);

  return (
    <RouteDonationsBoundary status={status} onResetFilters={resetFilters}>
      <DonationPartyOrigin
        party={party}
        years={activeYears}
        donations={donations}
      />
    </RouteDonationsBoundary>
  );
};
