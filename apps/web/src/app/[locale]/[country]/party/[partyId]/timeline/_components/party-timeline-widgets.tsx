"use client";

import type { Party } from "@donationwatch/core/types/party";

import { PartyField } from "@donationwatch/core/types/party";
import { sumPartyDonationsByYear } from "@donationwatch/data/queries/party-timeline-stats";
import { useCallback } from "react";

import type { RouteDonationsContextValue } from "@/components/donations/route-donations-context";

import { DonationPerMonthChart } from "@/components/charts/donation-per-month-chart";
import { DonationSumChart } from "@/components/charts/donation-sum-chart";
import {
  useRouteDonationsContext,
  useRouteStats,
} from "@/components/donations/route-donations-context";
import { PartyTimelineText } from "@/components/parties/party-timeline-text";

export const PartyTimelineSumChart = ({
  party,
  title,
  subtitle,
}: {
  party: Party;
  title: string;
  subtitle: string;
}) => {
  const {
    state: { donations, activeYears },
  } = useRouteDonationsContext();

  return (
    <DonationSumChart
      title={title}
      subtitle={subtitle}
      years={activeYears}
      parties={[party]}
      limitToFirstDateYear={true}
      donations={donations}
    />
  );
};

export const PartyTimelinePerYearChart = ({
  party,
  title,
  subtitle,
}: {
  party: Party;
  title: string;
  subtitle: string;
}) => {
  const {
    state: { donations, activeYears },
  } = useRouteDonationsContext();

  return (
    <div className="mb-6">
      <DonationPerMonthChart
        donations={donations}
        title={title}
        resolution={"year"}
        subtitle={subtitle}
        years={activeYears}
        parties={[party]}
      />
    </div>
  );
};

/** The per-year totals: precomputed until the donations are ready, then from the filtered donations. */
export const PartyTimelineYearList = ({
  party,
  ssrYearSums,
}: {
  party: Party;
  ssrYearSums: Record<string, number>;
}) => {
  const compute = useCallback(
    ({ donations }: RouteDonationsContextValue["state"]) =>
      sumPartyDonationsByYear(donations, party[PartyField.Id]),
    [party],
  );
  const yearSums = useRouteStats(ssrYearSums, compute);

  return <PartyTimelineText yearSums={yearSums} />;
};
