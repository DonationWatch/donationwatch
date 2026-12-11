"use client";
import type { Donation } from "@donationwatch/core/types/donation";
import type { PartyYearSums } from "@donationwatch/core/utils/party-weight";

import { DonationField } from "@donationwatch/core/types/donation";
import { donationYear } from "@donationwatch/core/utils/date";
import { Features, hasFeature } from "@donationwatch/core/utils/features";
import { notFound } from "next/navigation";
import { useEffect } from "react";

import { FilterEmptyState } from "@/components/filter/filter-empty-state";
import { Article } from "@/components/layout/article";
import Loading from "@/components/loading/loading";
import { useRequiredCountryConfig } from "@/components/providers/country-provider";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";
import { useDonorRouteDonations } from "@/hooks/use-route-donations";

import { DonorClientPageContent } from "./_components/donor-client-page-content";
import { DonorDonationTable } from "./_components/donor-donation-table";
import { DonorDonationTimeline } from "./_components/donor-donation-timeline";
import { DonorDonationTypes } from "./_components/donor-donation-types";
import { DonorLinkedDonation } from "./_components/donor-linked-donation";
import { DonorOriginalReceivers } from "./_components/donor-original-receivers";
import { DonorPartyWeight } from "./_components/donor-party-weight";

export const DonorClientPage = ({
  donorId,
  initialDonations,
  partyYearSums,
}: {
  donorId: string;
  initialDonations?: Donation[];
  /** Party totals for the parties and years this donor gave to. */
  partyYearSums?: PartyYearSums;
}) => {
  const countryConfig = useRequiredCountryConfig();
  const t = useTranslations("data");
  const {
    rawDonations,
    hasData,
    donations: filteredDonations,
    isLoading,
    isSyncing,
    error,
    isFiltered,
    resetFilters,
    filterActions: { setYearStats, setAvailableRange },
  } = useDonorRouteDonations(donorId, initialDonations);

  // Compute year stats exactly once when data loads
  useEffect(() => {
    if (!rawDonations.length) return;

    const sums: Record<number, number> = {};
    rawDonations.forEach((d) => {
      const y = parseInt(donationYear(d), 10);
      sums[y] = (sums[y] || 0) + d[DonationField.Amount];
    });

    const activeYears = Object.keys(sums)
      .map((y) => parseInt(y, 10))
      .toSorted((a, b) => a - b);
    if (activeYears.length > 0) {
      setAvailableRange([activeYears[0], activeYears[activeYears.length - 1]]);
    } else {
      setAvailableRange(null);
    }

    setYearStats(sums);
    return () => {
      setYearStats(null);
      setAvailableRange(null);
    };
  }, [rawDonations, setYearStats, setAvailableRange]);

  const activeDonations = isFiltered
    ? filteredDonations
    : filteredDonations.length > 0
      ? filteredDonations
      : rawDonations;

  if (activeDonations.length === 0) {
    if (isFiltered) {
      return (
        <Article>
          <FilterEmptyState onReset={resetFilters} />
        </Article>
      );
    }
    if (isSyncing) {
      return (
        <Article>
          <div className="flex h-dvh items-center justify-center">
            <Loading />
          </div>
        </Article>
      );
    }
  }

  return (
    <Article>
      {isLoading ? (
        <div className="flex h-dvh items-center justify-center">
          <Loading />
        </div>
      ) : error || !hasData ? (
        t("error")
      ) : !rawDonations.length ? (
        notFound()
      ) : (
        <>
          <DonorLinkedDonation donations={rawDonations} />
          <DonorClientPageContent donations={activeDonations} />
          <DonorDonationTimeline donations={activeDonations} />
          {partyYearSums ? (
            <DonorPartyWeight
              donations={activeDonations}
              partyYearSums={partyYearSums}
            />
          ) : null}
          <DonorOriginalReceivers donations={activeDonations} />
          {hasFeature(countryConfig, Features.DonationType) ? (
            <DonorDonationTypes donations={activeDonations} />
          ) : null}
          <DonorDonationTable donations={activeDonations} />
        </>
      )}
    </Article>
  );
};
