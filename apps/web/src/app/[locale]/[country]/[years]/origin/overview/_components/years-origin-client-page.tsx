"use client";

import { DonationYearOrigin } from "@/components/donations/donation-origin";
import { RouteDonationsBoundary } from "@/components/donations/route-donations-boundary";
import { useYearsRouteDonations } from "@/hooks/use-route-donations";

interface YearsOriginClientPageProps {
  years: string[];
}

export const YearsOriginClientPage = ({
  years,
}: YearsOriginClientPageProps) => {
  const { donations, activeYears, activeParties, status, resetFilters } =
    useYearsRouteDonations(years);

  return (
    <RouteDonationsBoundary status={status} onResetFilters={resetFilters}>
      <DonationYearOrigin
        parties={activeParties}
        years={activeYears}
        donations={donations}
      />
    </RouteDonationsBoundary>
  );
};
