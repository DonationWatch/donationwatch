"use client";
import type { AddressCountryCode } from "@donationwatch/core/types/country";
import type { Donation, ReceiverId } from "@donationwatch/core/types/donation";
import type { Party } from "@donationwatch/core/types/party";
import type { EChartsOption } from "echarts";

import { TrackedCountry } from "@donationwatch/core/types/country";
import {
  AddressField,
  DonationField,
} from "@donationwatch/core/types/donation";
import { PartyField } from "@donationwatch/core/types/party";
import { donationYear } from "@donationwatch/core/utils/date";
import { formatCountryCurrency } from "@donationwatch/core/utils/formatter";
import { createLambertConformalConicProjection } from "@donationwatch/core/utils/map";

import {
  usePartiesMap,
  useRequiredCountryConfig,
} from "@/components/providers/country-provider";
import { useBrowserBasedLocale } from "@/hooks/use-browser-based-locale";
import { useChart } from "@/hooks/use-chart";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";

import {
  ExpandableReactEchart,
  LoadingChartCard,
} from "./expandable-react-echart";

const DONATION_STATE_MAP_HEIGHT = 450;

export const DonationStateMapLoading = ({
  title,
  subtitle,
  years,
}: {
  title: string;
  subtitle: string;
  years?: string[];
}) => (
  <LoadingChartCard
    height={DONATION_STATE_MAP_HEIGHT}
    feature="map"
    title={title}
    subtitle={subtitle}
    years={years}
  />
);

export const DonationStateMap = ({
  donations,
  title: chartTitle,
  subtitle,
  parties,
  years,
}: {
  parties: Party[];
  years: string[];
  title: string;
  subtitle: string;
  donations: Donation[];
}) => {
  const country = useRequiredCountryConfig();
  const t = useTranslations();
  const browserBasedLocale = useBrowserBasedLocale();
  const { isMobile, backgroundColor, isDark } = useChart();
  const partiesMap = usePartiesMap();

  const countryCode = country.code;
  const isEu = country.id === TrackedCountry.europeanunion;

  const stateDonations: Record<string, number> = {};

  const yearsSet = new Set(years);
  const partiesSet = new Set(parties.map((p) => p[PartyField.Id]));
  const foundParties = new Set<string>();

  const statePartyDonations = country.states.reduce<
    Record<string, Record<string, number>>
  >((acc, state) => {
    acc[state] = {};
    return acc;
  }, {});

  donations.forEach((donation) => {
    if (
      !isEu &&
      donation[DonationField.Address][AddressField.Country] !== countryCode
    )
      return;
    if (!partiesSet.has(donation[DonationField.Receiver])) return;
    if (!yearsSet.has(donationYear(donation))) return;
    if (!donation[DonationField.Address][AddressField.State]) return;

    const state = donation[DonationField.Address][AddressField.State];

    foundParties.add(donation[DonationField.Receiver]);

    stateDonations[state] ??= 0;
    stateDonations[state] += donation[DonationField.Amount];
    statePartyDonations[state] ??= {};
    statePartyDonations[state][donation[DonationField.Receiver]] ??= 0;
    statePartyDonations[state][donation[DonationField.Receiver]] +=
      donation[DonationField.Amount];
  });

  const max = Math.max(...Object.values(stateDonations)) ?? 0;
  const min = 0;

  const option: EChartsOption = {
    grid: {
      top: 20,
      right: 20,
      bottom: 20,
      left: 20,
    },
    backgroundColor,
    visualMap: {
      min,
      max,
      bottom: 20,
      right: 20,
      orient: isMobile ? "horizontal" : "vertical",
      formatter: (value) =>
        formatCountryCurrency(browserBasedLocale, value as number, country),
      inRange: {
        color: [
          "#fff",
          "#e0e7ff",
          "#c7d2fe",
          "#a5b4fc",
          "#818cf8",
          "#6366f1",
          "#4f46e5",
          "#4338ca",
          "#3730a3",
          "#312e81",
          "#1e1b4b",
        ],
      },

      calculable: true,
    },
    series: [
      {
        type: "map",
        roam: false,
        map: countryCode,
        emphasis: {
          label: {
            show: false,
          },
        },
        select: {
          disabled: true,
        },
        itemStyle: {
          areaColor: "#fff",
          borderColor: isDark ? "#171717" : "#737373",
        },
        projection: createLambertConformalConicProjection(country.projection!),
        showLegendSymbol: false,
        nameProperty: "name",
        label: {
          formatter: (params) => {
            return isEu
              ? t(`countries.${params.name as AddressCountryCode}`)
              : // @ts-expect-error - The translation key is dynamic, but we ensure that it exists by checking the presence of the state and country fields.
                t(`state.${country.id}.${params.name}`);
          },
        },
        tooltip: {
          confine: true,
          formatter: (params) => {
            const state = params.name;
            const value = params.value as number;

            let tooltipContent = `<div class="min-w-[200px] text-lg font-semibold leading-normal">${
              isEu
                ? t(`countries.${state as AddressCountryCode}`)
                : // @ts-expect-error - The translation key is dynamic, but we ensure that it exists by checking the presence of the state and country fields.
                  t(`state.${country.id}.${state}`)
            }</div>`;

            tooltipContent += `<div class="flex justify-between"><div class="font-semibold leading-normal">${t(
              "sum",
            )}</div>${formatCountryCurrency(browserBasedLocale, Number.isNaN(value) ? 0 : value, country)}</div>`;

            const donations = (
              Object.entries(statePartyDonations[params.name] ?? {}) as [
                ReceiverId,
                number,
              ][]
            )
              .toSorted(([, sumA], [, sumB]) => sumB - sumA)
              .map(([party, sum]) => {
                return `<div>
                  <div class="flex items-center font-semibold">
                    <div class="mr-2 inline-block h-2 w-2 shrink-0 rounded-full border border-solid border-transparent dark:border-zinc-600" style="background-color: ${partiesMap[party][PartyField.Color]}"></div>
                    <div>${partiesMap[party][PartyField.Short]}</div>
                  </div> 
                  ${formatCountryCurrency(browserBasedLocale, sum, country)}
                </div>`;
              });

            if (donations.length) {
              tooltipContent += `<div class="border-t my-2 border-zinc-400"></div><div class="flex flex-col space-y-2">${donations.join(
                "",
              )}</div>`;
            }

            return tooltipContent;
          },
        },
        data: Object.entries(stateDonations).map(([state, amount]) => ({
          name: state,
          value: amount,
        })),
      },
    ],
    tooltip: {},
    legend: {},
  };

  return (
    <ExpandableReactEchart
      height={DONATION_STATE_MAP_HEIGHT}
      feature="map"
      option={option}
      title={chartTitle}
      subtitle={subtitle}
      years={years}
    />
  );
};
