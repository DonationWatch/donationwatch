"use client";

import { useMemo } from "react";

import type { InterestsScope } from "@/components/interests/interests-context";

import { DonationYearsTreemap } from "@/components/charts/donation-years-treemap";
import { DonorReceiverHistogram } from "@/components/charts/donor-receiver-histogram";
import {
  RouteDonationsReady,
  useRouteDonationsContext,
} from "@/components/donations/route-donations-context";
import { DonorYearOverview } from "@/components/donors/donor-year-overview";
import { YearsDonorHistogramText } from "@/components/donors/years-donor-histogram-text";
import { YearsDonorPageText } from "@/components/donors/years-donor-page-text";
import { InterestsSection } from "@/components/interests/party-interests-section";

import { useYearsDonorsStats } from "./years-donors-stats-context";

/** The donor facts of the lead. */
export const YearsDonorsLeadText = () => {
  const {
    state: { stats },
    meta: { years },
  } = useYearsDonorsStats();

  if (!stats) return null;

  return <YearsDonorPageText years={years} highlights={stats.highlights} />;
};

export const YearsDonorsTreemap = ({
  title,
  subtitle,
}: {
  title: string;
  subtitle: string;
}) => {
  const {
    state: { donations, activeYears, activeParties },
  } = useRouteDonationsContext();

  return (
    <div>
      <DonationYearsTreemap
        years={activeYears}
        parties={activeParties}
        title={title}
        subtitle={subtitle}
        donations={donations}
      />
    </div>
  );
};

export const YearsDonorsHistogram = ({
  title,
  subtitle,
}: {
  title: string;
  subtitle: string;
}) => {
  const {
    state: { donations, activeYears, activeParties },
  } = useRouteDonationsContext();

  return (
    <div className="mb-6">
      <DonorReceiverHistogram
        years={activeYears}
        parties={activeParties}
        title={title}
        subtitle={subtitle}
        donations={donations}
      />
    </div>
  );
};

/** The text below the histogram; the donor lists of its rows need the loaded donations. */
export const YearsDonorsHistogramText = () => {
  const {
    state: { stats, donorSumsByPartyCount },
    meta: { years },
  } = useYearsDonorsStats();

  if (!stats) return null;

  return (
    <YearsDonorHistogramText
      years={years}
      buckets={stats.highlights.partyCountBuckets}
      donorSumsByPartyCount={donorSumsByPartyCount}
    />
  );
};

export const YearsDonorsInterests = () => {
  const {
    state: { stats },
    meta: { years, donorInterests },
  } = useYearsDonorsStats();
  const {
    state: { donations },
  } = useRouteDonationsContext();

  const scope = useMemo<InterestsScope>(
    () => ({ kind: "years", years }),
    [years],
  );

  if (!donorInterests) return null;

  return (
    <InterestsSection.Provider
      scope={scope}
      summary={stats?.interests ?? null}
      donations={donations}
      donorInterests={donorInterests}
    >
      <InterestsSection.Frame>
        <InterestsSection.Intro />
        <RouteDonationsReady fallback={<InterestsSection.LoadingChart />}>
          <InterestsSection.Chart />
        </RouteDonationsReady>
        <InterestsSection.Findings />
      </InterestsSection.Frame>
    </InterestsSection.Provider>
  );
};

export const YearsDonorsList = () => {
  const {
    state: { donations, activeYears },
  } = useRouteDonationsContext();

  return <DonorYearOverview years={activeYears} donations={donations} />;
};
