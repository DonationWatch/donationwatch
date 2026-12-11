"use client";

import type { DonorInterestMap } from "@donationwatch/core/types/interests";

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

export const YearsDonorsLeadText = () => {
  const {
    state: { donations, activeYears, activeParties },
  } = useRouteDonationsContext();

  return (
    <YearsDonorPageText
      years={activeYears}
      parties={activeParties}
      donations={donations}
    />
  );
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
    <>
      <div className="mb-6">
        <DonorReceiverHistogram
          years={activeYears}
          parties={activeParties}
          title={title}
          subtitle={subtitle}
          donations={donations}
        />
      </div>
      <YearsDonorHistogramText
        years={activeYears}
        parties={activeParties}
        donations={donations}
      />
    </>
  );
};

export const YearsDonorsInterests = ({
  donorInterests,
}: {
  donorInterests: DonorInterestMap;
}) => {
  const {
    state: { donations, activeYears },
  } = useRouteDonationsContext();

  const scope = useMemo<InterestsScope>(
    () => ({ kind: "years", years: activeYears }),
    [activeYears],
  );

  return (
    <InterestsSection.Provider
      scope={scope}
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
