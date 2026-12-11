"use client";

import { DonationPerMonthChart } from "@/components/charts/donation-per-month-chart";
import { DonationSumChart } from "@/components/charts/donation-sum-chart";
import { useRouteDonationsContext } from "@/components/donations/route-donations-context";
import { YearBarsPageText } from "@/components/years/year-bars-page-text";
import { YearTimelineYearText } from "@/components/years/year-timeline-year-text";
import { YearTimeseriesText } from "@/components/years/year-timeseries-text";

export const YearsTimelineTimeseriesText = () => {
  const {
    state: { donations, activeYears, activeParties },
  } = useRouteDonationsContext();

  return (
    <YearTimeseriesText
      parties={activeParties}
      years={activeYears}
      donations={donations}
    />
  );
};

export const YearsTimelineSumChart = ({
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
    <DonationSumChart
      title={title}
      subtitle={subtitle}
      years={activeYears}
      parties={activeParties}
      donations={donations}
    />
  );
};

export const YearsTimelinePeriodText = ({
  resolution,
}: {
  resolution: "month" | "year";
}) => {
  const {
    state: { donations, activeYears, activeParties },
  } = useRouteDonationsContext();

  if (resolution === "month") {
    return (
      <YearBarsPageText
        parties={activeParties}
        years={activeYears}
        donations={donations}
      />
    );
  }

  return (
    <YearTimelineYearText
      parties={activeParties}
      years={activeYears}
      donations={donations}
    />
  );
};

export const YearsTimelinePerMonthChart = ({
  resolution,
  title,
  subtitle,
}: {
  resolution: "month" | "year";
  title: string;
  subtitle: string;
}) => {
  const {
    state: { donations, activeYears, activeParties },
  } = useRouteDonationsContext();

  return (
    <div>
      <DonationPerMonthChart
        title={title}
        subtitle={subtitle}
        resolution={resolution}
        years={activeYears}
        parties={activeParties}
        donations={donations}
      />
    </div>
  );
};
