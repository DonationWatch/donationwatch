"use client";
import type { Donation, ReceiverId } from "@donationwatch/core/types/donation";
import type { Party } from "@donationwatch/core/types/party";
import type { EChartsOption, TreemapSeriesOption } from "echarts";
import type { TreemapSeriesNodeItemOption } from "echarts/types/src/chart/treemap/TreemapSeries.js";

import { DonationField } from "@donationwatch/core/types/donation";
import { DonorType } from "@donationwatch/core/types/donor";
import { PartyField } from "@donationwatch/core/types/party";
import { donorTypeColor } from "@donationwatch/core/utils/color";
import { donationYear } from "@donationwatch/core/utils/date";
import { formatCountryCurrency } from "@donationwatch/core/utils/formatter";
import { clientSha1 } from "@donationwatch/core/utils/hash";
import { useLocale } from "next-intl";
import { useRouter } from "next/navigation";

import {
  usePartiesMap,
  useRequiredCountryConfig,
} from "@/components/providers/country-provider";
import { useBrowserBasedLocale } from "@/hooks/use-browser-based-locale";
import { useChart } from "@/hooks/use-chart";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";

import { ExpandableReactEchart } from "./expandable-react-echart";

export const LoadedDonorTypeTreemap = ({
  title,
  subtitle,
  donations,
  parties = [],
  years = [],
}: {
  title: string;
  subtitle: string;
  donations: Donation[];
  parties?: Party[];
  years?: string[];
}) => {
  const country = useRequiredCountryConfig();
  const t = useTranslations();
  const locale = useLocale();
  const browserBasedLocale = useBrowserBasedLocale();
  const partiesMap = usePartiesMap();

  const yearsSet = new Set<string>(years);
  const partiesSet = new Set<Party>(parties);

  donations.forEach((donation) => {
    if (!years.length) {
      yearsSet.add(donationYear(donation));
    }
    if (!parties.length) {
      partiesSet.add(partiesMap[donation[DonationField.Receiver]]);
    }
  });

  years = years.length ? years : Array.from(yearsSet);
  parties = parties.length ? parties : Array.from(partiesSet);

  const router = useRouter();
  const { backgroundColor, isMobile, treemapBorderColor } = useChart();

  if (!donations.length) return null;

  const partyIdsSet = new Set<string>(parties.map((p) => p[PartyField.Id]));
  const hasPartyLabel = parties.length > 1;

  const typeDonations: Partial<Record<DonorType, Donation[]>> = {};

  donations.forEach((donation) => {
    if (!yearsSet.has(donationYear(donation))) return;
    if (!partyIdsSet.has(donation[DonationField.Receiver])) return;

    const type = donation[DonationField.DonorType] ?? DonorType.Other;
    typeDonations[type] ??= [];
    typeDonations[type].push(donation);
  });

  const treemapData: TreemapSeriesNodeItemOption[] = [];

  Object.entries(typeDonations).forEach(([type, donations]) => {
    const groupedDonations = donations.reduce<Record<string, Donation[]>>(
      (acc, donation) => {
        acc[donation[DonationField.Receiver]] ??= [];
        acc[donation[DonationField.Receiver]].push(donation);
        return acc;
      },
      {},
    );

    const children: TreemapSeriesNodeItemOption[] = [];
    Object.entries(groupedDonations).forEach(([receiver, donations]) => {
      const party = partiesMap[receiver as ReceiverId];

      // group donations by donor
      const donationByDonor = donations.reduce(
        (acc: Record<string, Donation[]>, donation) => {
          acc[donation[DonationField.DonorName]] ??= [];
          acc[donation[DonationField.DonorName]].push(donation);
          return acc;
        },
        {},
      );

      children.push({
        id: party[PartyField.Id],
        name: party[PartyField.Short],
        children: Object.entries(donationByDonor).map(([donor, donations]) => {
          return {
            id: donor,
            name: donor,
            value: donations.reduce(
              (sum, donation) => sum + donation[DonationField.Amount],
              0,
            ),
            label: {
              position: "insideTopLeft",
              formatter(params) {
                return `{name|${donor}}\n{value|${formatCountryCurrency(browserBasedLocale, params.value as number, country)}}`;
              },
              itemStyle: {
                color: donorTypeColor(type as unknown as DonorType),
              },
              rich: {
                name: {
                  fontWeight: "bold",
                  padding: [0, 0, 4, 0],
                  // textBorderColor: `color-mix(in srgb, ${party[PartyField.Color]} 40%, black)`,
                  textBorderWidth: 3,
                  textShadowBlur: 0,
                },
                value: {
                  // textBorderColor: `color-mix(in srgb, ${party[PartyField.Color]} 40%, black)`,
                  textBorderWidth: 3,
                  textShadowBlur: 0,
                },
              },
            },
          };
        }),
        itemStyle: {
          borderRadius: 2,
        },
        label: {
          position: "insideTopLeft",
          formatter(params) {
            return (
              (hasPartyLabel ? `{name|${party[PartyField.Short]}}\n` : "") +
              `{value|${formatCountryCurrency(browserBasedLocale, params.value as number, country)}}`
            );
          },
          rich: {
            name: {
              fontWeight: "bold",
              padding: [0, 0, 4, 0],
              // textBorderColor: `color-mix(in srgb, ${party[PartyField.Color]} 40%, black)`,
              textBorderWidth: 3,
              textShadowBlur: 0,
            },
            value: {
              // textBorderColor: `color-mix(in srgb, ${party[PartyField.Color]} 40%, black)`,
              textBorderWidth: 3,
              textShadowBlur: 0,
            },
          },
        },
        // @ts-expect-error Somehow the types are incorrect
        tooltip: {
          show: true,
          // @ts-expect-error Somehow the types are incorrect
          formatter: (params) => {
            if (params.treeAncestors.length !== 3) return "";

            const partyPart = `<div class="flex items-center font-semibold"><div class="mr-2 inline-block h-2 w-2 shrink-0 rounded-full border border-solid border-transparent dark:border-zinc-600" style="background-color: ${party[PartyField.Color]}"></div>
        <div>${party[PartyField.Short]}</div>
      </div></div>`;

            return `<div class="max-w-60 text-wrap">${partyPart}<div>${formatCountryCurrency(browserBasedLocale, params.value as number, country)}</div></div>`;
          },
        },
      });
    });

    treemapData.push({
      id: type,
      name: type,
      value: donations.reduce(
        (sum, donation) => sum + donation[DonationField.Amount],
        0,
      ),
      // colorSaturation: [0.35, 0.5],
      upperLabel: {
        show: true,
        rich: {
          value: {
            align: "right",
            padding: [7, 4, 0, 4],
          },
          name: {
            padding: [7, 4, 0, 4],
          },
        },
        height: 24,
      },
      itemStyle: {
        borderRadius: 2,
        borderWidth: 3,
        gapWidth: 2,
        borderColor: treemapBorderColor,
      },
      children,
    });
  });

  const option: EChartsOption = {
    backgroundColor,
    tooltip: {
      confine: true,
      show: true,
      formatter: (params) => {
        if (Array.isArray(params)) return "";

        // @ts-expect-error Somehow the types are incorrect
        const treeAncestors: unknown[] = params.treeAncestors;
        let content = "";

        if (treeAncestors.length === 1) return "";

        if (treeAncestors.length === 2) {
          // is "root" level
          const categoryName = t(
            `donor_type.${params.name as unknown as DonorType}`,
          );
          content = `<div class="font-semibold">${categoryName}</div> <div>${formatCountryCurrency(browserBasedLocale, params.value as number, country)}</div>`;
        }

        if (treeAncestors.length === 3) return "";

        if (treeAncestors.length === 4) {
          content = `<div class="font-semibold">${params.name}</div> <div>${formatCountryCurrency(browserBasedLocale, params.value as number, country)}</div>`;
        }

        return `<div class="max-w-60 text-wrap">${content}</div>`;
      },
    },
    series: {
      name: t("years.title"),
      type: "treemap",
      roam: !isMobile,
      nodeClick: false,
      visibleMin: 300,
      top: 20,
      bottom: 20,
      left: 20,
      right: 20,
      upperLabel: {
        show: false,
      },
      breadcrumb: {
        show: false,
      },
      label: {
        position: "insideTopLeft",
        formatter(params) {
          // @ts-expect-error Somehow the types are incorrect
          const treeAncestors: unknown[] = params.treeAncestors;

          if (treeAncestors.length === 1) return "";

          if (treeAncestors.length === 2) {
            // is "root" level
            return `{name|${t(`donor_type.${params.name as unknown as DonorType}`)}} {value|${formatCountryCurrency(browserBasedLocale, params.value as number, country)}}`;
          }

          return ``;
        },
        rich: {
          name: {
            fontWeight: "bold",
            padding: [0, 0, 4, 0],
            textBorderColor: "rgba(0,0,0,.5)",
            textBorderWidth: 3,
          },
          value: {
            fontWeight: "bold",
            textBorderColor: "rgba(0,0,0,.5)",
            textBorderWidth: 3,
          },
        },
      },
      itemStyle: {
        gapWidth: 2,
        borderColor: "transparent",
      },
      data: treemapData,
    } satisfies TreemapSeriesOption,
  };
  return (
    <ExpandableReactEchart
      height={600}
      title={title}
      subtitle={subtitle}
      years={years}
      feature="treemap"
      option={option}
      onClick={(params) => {
        if (params.componentType !== "series") return;
        if (params.componentSubType !== "treemap") return;

        // @ts-expect-error Somehow the types are incorrect
        const dataId: string | undefined = params.data?.["id"];
        if (!dataId) return;

        if (params.treeAncestors.length === 4) {
          // is donor level
          void clientSha1(dataId).then((donorId) => {
            router.push(`/${locale}/${country.id}/donor/${donorId}`);
          });
        }
      }}
    />
  );
};

export const LoadingPartyDonorTypeTreemap = ({
  party,
  title,
  subtitle,
  donations,
}: {
  party: Party;
  title: string;
  subtitle: string;
  donations: Donation[];
}) => {
  return (
    <LoadedDonorTypeTreemap
      title={title}
      subtitle={subtitle}
      donations={donations}
      parties={[party]}
      years={[]}
    />
  );
};
