"use client";

import type { Party } from "@donationwatch/core/types/party";

import { DonationPerMonthChart } from "@/components/charts/donation-per-month-chart";
import { DonationSumChart } from "@/components/charts/donation-sum-chart";
import { useRouteDonationsContext } from "@/components/donations/route-donations-context";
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

export const PartyTimelineYearList = ({ party }: { party: Party }) => {
  const {
    state: { donations },
  } = useRouteDonationsContext();

  return <PartyTimelineText party={party} donations={donations} />;
};
