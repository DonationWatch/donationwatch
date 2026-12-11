"use client";

import type { Party } from "@donationwatch/core/types/party";

import {
  DonationOriginBreakdown,
  DonationOriginSumText,
} from "@/components/donations/donation-origin";
import { useRouteDonationsContext } from "@/components/donations/route-donations-context";

export const PartyOriginSumText = ({ party }: { party: Party }) => {
  const {
    state: { donations, activeYears },
  } = useRouteDonationsContext();

  return (
    <DonationOriginSumText
      years={activeYears}
      parties={[party]}
      donations={donations}
    />
  );
};

export const PartyOriginBreakdown = ({
  party,
  subtitle,
}: {
  party: Party;
  subtitle: string;
}) => {
  const {
    state: { donations, activeYears },
  } = useRouteDonationsContext();

  return (
    <DonationOriginBreakdown
      years={activeYears}
      parties={[party]}
      donations={donations}
      subtitle={subtitle}
    />
  );
};
