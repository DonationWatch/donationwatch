"use client";

import {
  type Donation,
  DonationField,
} from "@donationwatch/core/types/donation";
import { getCountryName } from "@donationwatch/core/utils/countries";
import { donationYear } from "@donationwatch/core/utils/date";
import { formatYearsRange } from "@donationwatch/core/utils/formatter";
import { Button } from "@donationwatch/ui/components/button";
import { useMemo } from "react";

import { EChartsRacingBars } from "@/components/charts/echarts-racing-bars";
import { useRequiredCountryConfig } from "@/components/providers/country-provider";
import { YearRangeSelector } from "@/components/years/year-range-selector";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";

import {
  DURATION_OPTIONS,
  GROUP_BY_OPTIONS,
  useRacingBarsParams,
} from "./racing-bars-params";

/** Year range, grouping and duration selectors for the current RacingBars*ParamsProvider. */
export const RacingBarsControls = () => {
  const countryConfig = useRequiredCountryConfig();
  const tBarChartRace = useTranslations("bar_chart_race");
  const {
    state: { fromYear, toYear, groupBy, duration },
    actions: { setFromYear, setToYear, setGroupBy, setDuration },
  } = useRacingBarsParams();

  return (
    <>
      <YearRangeSelector
        countryConfig={countryConfig}
        fromYear={fromYear}
        toYear={toYear}
        setFromYear={setFromYear}
        setToYear={setToYear}
      />

      <fieldset className="m-0 border-0 p-0">
        <legend className="mb-2 text-sm font-medium">
          {tBarChartRace("group_by.label")}
        </legend>
        <div
          className="flex gap-2"
          role="group"
          aria-label={tBarChartRace("group_by.label")}
        >
          {GROUP_BY_OPTIONS.map((value) => (
            <Button
              key={value}
              variant={groupBy === value ? "default" : "outline"}
              onClick={() => setGroupBy(value)}
              aria-pressed={groupBy === value}
            >
              {tBarChartRace(`group_by.${value}`)}
            </Button>
          ))}
        </div>
      </fieldset>

      <fieldset className="m-0 border-0 p-0">
        <legend className="mb-2 text-sm font-medium">
          {tBarChartRace("animation_duration")}
        </legend>
        <div
          className="flex gap-2"
          role="group"
          aria-label={tBarChartRace("animation_duration")}
        >
          {DURATION_OPTIONS.map((value) => (
            <Button
              key={value}
              variant={duration === value ? "default" : "outline"}
              size="sm"
              onClick={() => setDuration(value)}
              aria-pressed={duration === value}
            >
              {tBarChartRace("duration_s", {
                seconds: String(Number(value) / 1000),
              })}
            </Button>
          ))}
        </div>
      </fieldset>
    </>
  );
};

/** The racing bar chart of `allDonations` within the selected years. */
export const RacingBarsChart = ({
  allDonations,
}: {
  allDonations: Donation[];
}) => {
  const countryConfig = useRequiredCountryConfig();
  const tCountries = useTranslations("countries");
  const tBarChartRace = useTranslations("bar_chart_race");
  const {
    state: { fromYear, toYear, selectedYears, groupBy, duration },
  } = useRacingBarsParams();

  const filteredDonations = useMemo(() => {
    // If all years are selected, return all donations directly (optimization)
    if (selectedYears.length === countryConfig.years.length) {
      return allDonations;
    }

    const yearSet = new Set(selectedYears);
    return allDonations.filter((d) => yearSet.has(donationYear(d)));
  }, [allDonations, selectedYears, countryConfig.years.length]);

  if (!filteredDonations.length) return tBarChartRace("no_data");

  return (
    <EChartsRacingBars
      key={`${fromYear}-${toYear}-${groupBy}-${duration}`}
      years={selectedYears}
      donations={filteredDonations}
      groupByField={
        groupBy === "receiver"
          ? DonationField.Receiver
          : DonationField.DonorName
      }
      currency={countryConfig.currency}
      title={tBarChartRace("chart_title")}
      subtitle={tBarChartRace("chart_subtitle", {
        years: formatYearsRange(selectedYears),
        country: getCountryName(countryConfig, tCountries),
      })}
      totalRuntimeMs={Number(duration)}
    />
  );
};
