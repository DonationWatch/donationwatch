import type { CountryConfig } from "@donationwatch/core/types/country-config";
import type { ReceiverId } from "@donationwatch/core/types/donation";
import type { Party } from "@donationwatch/core/types/party";
import type { BrowserBasedLocale } from "@donationwatch/core/utils/locales";
import type { EChartsOption, TreemapSeriesOption } from "echarts";
import type { TreemapSeriesNodeItemOption } from "echarts/types/src/chart/treemap/TreemapSeries.js";

import {
  DonationField,
  DonationType,
} from "@donationwatch/core/types/donation";
import { DonorType } from "@donationwatch/core/types/donor";
import { PartyField } from "@donationwatch/core/types/party";
import {
  donationTypeColor,
  donorTypeColor,
} from "@donationwatch/core/utils/color";
import { formatCountryCurrency } from "@donationwatch/core/utils/formatter";

import {
  type DonationChartBaseInput,
  filterScopedDonations,
  resolveDonationScope,
} from "./shared";
import {
  renderCategoryDonorTooltip,
  renderLabelValueTooltip,
  renderPartyValueTooltip,
} from "./tooltip-html";

export interface TreemapTreeParams {
  name?: string;
  value?: unknown;
  treeAncestors?: Array<{ name?: string }>;
}

const UPPER_LABEL_CONFIG = {
  show: true,
  rich: {
    value: {
      align: "right" as const,
      padding: [7, 4, 0, 4],
    },
    name: {
      padding: [7, 4, 0, 4],
    },
  },
  height: 24,
};

const ROOT_LABEL_RICH = {
  name: {
    fontWeight: "bold" as const,
    padding: [0, 0, 4, 0],
    textBorderColor: "rgba(0,0,0,.5)",
    textBorderWidth: 3,
  },
  value: {
    fontWeight: "bold" as const,
    textBorderColor: "rgba(0,0,0,.5)",
    textBorderWidth: 3,
  },
};

function createLeafLabelRich(borderColor?: string, boldValue = false) {
  const borderProps = borderColor ? { textBorderColor: borderColor } : {};
  return {
    name: {
      fontWeight: "bold" as const,
      padding: [0, 0, 4, 0],
      ...borderProps,
      textBorderWidth: 3,
      textShadowBlur: 0,
    },
    value: {
      ...(boldValue ? { fontWeight: "bold" as const } : {}),
      ...borderProps,
      textBorderWidth: 3,
      textShadowBlur: 0,
    },
  };
}

function createBaseTreemapSeries(config: {
  name?: string;
  isMobile: boolean;
  gapWidth?: number;
  data: TreemapSeriesNodeItemOption[];
  label: TreemapSeriesOption["label"];
}): TreemapSeriesOption {
  return {
    ...(config.name ? { name: config.name } : {}),
    type: "treemap",
    roam: !config.isMobile,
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
    label: config.label,
    itemStyle: {
      gapWidth: config.gapWidth ?? 2,
      borderColor: "transparent",
    },
    data: config.data,
  };
}

interface ScopedTreemapInput extends DonationChartBaseInput {
  treemapBorderColor: string;
  seriesName: string;
}

export interface DonationYearsTreemapInput extends ScopedTreemapInput {
  formatDonorName: (rawName: string) => string;
  tooSmallAreaColor?: string;
}

export function buildDonationYearsTreemapOption({
  donations,
  partiesMap,
  country,
  locale,
  backgroundColor,
  treemapBorderColor,
  isMobile,
  seriesName,
  formatDonorName,
  tooSmallAreaColor = "#6366f1",
  parties = [],
  years = [],
}: DonationYearsTreemapInput): {
  option: EChartsOption;
  years: string[];
  hasPartyLabel: boolean;
} {
  const scope = resolveDonationScope(donations, partiesMap, years, parties);
  const hasPartyLabel = scope.parties.length > 1;
  const scopedDonations = filterScopedDonations(donations, scope);

  const donorDonations: Record<string, typeof scopedDonations> = {};
  for (const donation of scopedDonations) {
    const donor = donation[DonationField.DonorName];
    donorDonations[donor] ??= [];
    donorDonations[donor].push(donation);
  }

  const treemapData: TreemapSeriesNodeItemOption[] = [];

  for (const [donor, donorList] of Object.entries(donorDonations)) {
    const groupedDonations = donorList.reduce<
      Record<string, typeof scopedDonations>
    >((acc, donation) => {
      const receiver = donation[DonationField.Receiver];
      acc[receiver] ??= [];
      acc[receiver].push(donation);
      return acc;
    }, {});

    const children: TreemapSeriesNodeItemOption[] = [];
    for (const [receiver, receiverDonations] of Object.entries(
      groupedDonations,
    )) {
      const sum = receiverDonations.reduce(
        (acc, donation) => acc + donation[DonationField.Amount],
        0,
      );
      const party = partiesMap[receiver as ReceiverId];
      const textBorderColor = `color-mix(in srgb, ${party[PartyField.Color]} 40%, black)`;

      children.push({
        id: party[PartyField.Id],
        name: party[PartyField.Short],
        value: sum,
        itemStyle: {
          borderRadius: 2,
          color: party[PartyField.Color],
        },
        label: {
          position: "insideTopLeft",
          formatter(params) {
            return (
              (hasPartyLabel ? `{name|${party[PartyField.Short]}}\n` : "") +
              `{value|${formatCountryCurrency(locale, params.value as number, country)}}`
            );
          },
          rich: createLeafLabelRich(textBorderColor),
        },
        tooltip: {
          show: true,
          formatter: (params: unknown) => {
            const typed = params as TreemapTreeParams;
            if (typed.treeAncestors?.length !== 3) return "";
            return renderPartyValueTooltip(
              party[PartyField.Color],
              party[PartyField.Short],
              formatCountryCurrency(locale, typed.value as number, country),
            );
          },
        },
      } as TreemapSeriesNodeItemOption);
    }

    treemapData.push({
      id: donor,
      name: donor,
      value: donorList.reduce(
        (acc, donation) => acc + donation[DonationField.Amount],
        0,
      ),
      colorSaturation: [0.35, 0.5],
      upperLabel: UPPER_LABEL_CONFIG,
      itemStyle: {
        color: tooSmallAreaColor,
        borderRadius: 2,
        borderWidth: 3,
        gapWidth: 2,
        borderColor: treemapBorderColor,
      },
      children,
    });
  }

  const option: EChartsOption = {
    backgroundColor,
    tooltip: {
      confine: true,
      show: true,
      formatter: (params) => {
        if (Array.isArray(params)) return "";
        const typed = params as unknown as TreemapTreeParams;
        if ((typed.treeAncestors?.length ?? 0) !== 2) return "";

        return renderLabelValueTooltip(
          typed.name ?? "",
          formatCountryCurrency(locale, typed.value as number, country),
        );
      },
    },
    series: createBaseTreemapSeries({
      name: seriesName,
      isMobile,
      data: treemapData,
      label: {
        position: "insideTopLeft",
        formatter(params) {
          const typed = params as unknown as TreemapTreeParams;
          if ((typed.treeAncestors?.length ?? 0) !== 2) return "";
          return `{name|${formatDonorName(typed.name ?? "")}} {value|${formatCountryCurrency(locale, typed.value as number, country)}}`;
        },
        rich: ROOT_LABEL_RICH,
      },
    }),
  };

  return { option, years: scope.years, hasPartyLabel };
}

export interface DonationTypesTreemapInput extends ScopedTreemapInput {
  formatDonorName: (rawName: string) => string;
  formatDonationType: (type: DonationType) => string;
}

export function buildDonationTypesTreemapOption({
  donations,
  partiesMap,
  country,
  locale,
  backgroundColor,
  treemapBorderColor,
  isMobile,
  seriesName,
  formatDonorName,
  formatDonationType,
  parties = [],
  years = [],
}: DonationTypesTreemapInput): {
  option: EChartsOption;
  years: string[];
} {
  const scope = resolveDonationScope(donations, partiesMap, years, parties);
  const scopedDonations = filterScopedDonations(donations, scope);

  const typeDonations: Partial<Record<DonationType, typeof scopedDonations>> =
    {};
  for (const donation of scopedDonations) {
    const type = donation[DonationField.DonationType] ?? DonationType.Money;
    typeDonations[type] ??= [];
    typeDonations[type]!.push(donation);
  }

  const sortedTypeEntries = Object.entries(typeDonations).toSorted(
    ([, a], [, b]) => {
      const sumA = a!.reduce((s, d) => s + d[DonationField.Amount], 0);
      const sumB = b!.reduce((s, d) => s + d[DonationField.Amount], 0);
      return sumB - sumA;
    },
  );

  const treemapData: TreemapSeriesNodeItemOption[] = [];

  for (const [typeStr, donationsForType] of sortedTypeEntries) {
    const type = Number(typeStr) as DonationType;
    const color = donationTypeColor(type);
    const typeLabel = formatDonationType(type);

    const donationByDonor = donationsForType!.reduce<
      Record<string, typeof scopedDonations>
    >((acc, donation) => {
      const donor = donation[DonationField.DonorName];
      acc[donor] ??= [];
      acc[donor].push(donation);
      return acc;
    }, {});

    const children: TreemapSeriesNodeItemOption[] = Object.entries(
      donationByDonor,
    ).map(([donor, donorDonations]) => {
      const donorDisplayName = formatDonorName(donor);
      const donorSum = donorDonations.reduce(
        (sum, donation) => sum + donation[DonationField.Amount],
        0,
      );

      return {
        id: donor,
        name: donorDisplayName,
        value: donorSum,
        itemStyle: {
          color,
          borderRadius: 2,
        },
        label: {
          position: "insideTopLeft",
          formatter(params) {
            return `{name|${donorDisplayName}}\n{value|${formatCountryCurrency(locale, params.value as number, country)}}`;
          },
          rich: createLeafLabelRich(),
        },
        tooltip: {
          show: true,
          formatter: () =>
            renderCategoryDonorTooltip(
              color,
              typeLabel,
              donorDisplayName,
              formatCountryCurrency(locale, donorSum, country),
            ),
        },
      };
    });

    const typeTotal = donationsForType!.reduce(
      (sum, donation) => sum + donation[DonationField.Amount],
      0,
    );

    treemapData.push({
      id: `${type}`,
      name: `${type}`,
      value: typeTotal,
      upperLabel: UPPER_LABEL_CONFIG,
      itemStyle: {
        borderRadius: 2,
        borderWidth: 3,
        gapWidth: 2,
        borderColor: treemapBorderColor,
      },
      children,
    });
  }

  const option: EChartsOption = {
    backgroundColor,
    tooltip: {
      confine: true,
      show: true,
      formatter: (params) => {
        if (Array.isArray(params)) return "";
        const typed = params as unknown as TreemapTreeParams;
        const ancestors = typed.treeAncestors ?? [];

        if (ancestors.length === 2) {
          const type = Number(typed.name) as DonationType;
          return renderLabelValueTooltip(
            formatDonationType(type),
            formatCountryCurrency(locale, typed.value as number, country),
          );
        }

        if (ancestors.length === 3) {
          const parentType = Number(ancestors[1]?.name) as DonationType;
          return renderCategoryDonorTooltip(
            donationTypeColor(parentType),
            formatDonationType(parentType),
            typed.name ?? "",
            formatCountryCurrency(locale, typed.value as number, country),
          );
        }

        return "";
      },
    },
    series: createBaseTreemapSeries({
      name: seriesName,
      isMobile,
      data: treemapData,
      label: {
        position: "insideTopLeft",
        formatter(params) {
          const typed = params as unknown as TreemapTreeParams;
          if ((typed.treeAncestors?.length ?? 0) !== 2) return "";
          const type = Number(typed.name) as DonationType;
          return `{name|${formatDonationType(type)}} {value|${formatCountryCurrency(locale, typed.value as number, country)}}`;
        },
        rich: ROOT_LABEL_RICH,
      },
    }),
  };

  return { option, years: scope.years };
}

export interface DonorTypesTreemapInput extends ScopedTreemapInput {
  formatDonorType: (type: DonorType) => string;
}

export function buildDonorTypesTreemapOption({
  donations,
  partiesMap,
  country,
  locale,
  backgroundColor,
  treemapBorderColor,
  isMobile,
  seriesName,
  formatDonorType,
  parties = [],
  years = [],
}: DonorTypesTreemapInput): {
  option: EChartsOption;
  years: string[];
} {
  const scope = resolveDonationScope(donations, partiesMap, years, parties);
  const hasPartyLabel = scope.parties.length > 1;
  const scopedDonations = filterScopedDonations(donations, scope);

  const typeDonations: Partial<Record<DonorType, typeof scopedDonations>> = {};
  for (const donation of scopedDonations) {
    const type = donation[DonationField.DonorType] ?? DonorType.Other;
    typeDonations[type] ??= [];
    typeDonations[type]!.push(donation);
  }

  const treemapData: TreemapSeriesNodeItemOption[] = [];

  for (const [typeStr, donationsForType] of Object.entries(typeDonations)) {
    const donorType = Number(typeStr) as DonorType;
    const typeColor = donorTypeColor(donorType);

    const groupedDonations = donationsForType!.reduce<
      Record<string, typeof scopedDonations>
    >((acc, donation) => {
      const receiver = donation[DonationField.Receiver];
      acc[receiver] ??= [];
      acc[receiver].push(donation);
      return acc;
    }, {});

    const children: TreemapSeriesNodeItemOption[] = [];
    for (const [receiver, receiverDonations] of Object.entries(
      groupedDonations,
    )) {
      const party = partiesMap[receiver as ReceiverId];

      const donationByDonor = receiverDonations.reduce<
        Record<string, typeof scopedDonations>
      >((acc, donation) => {
        const donor = donation[DonationField.DonorName];
        acc[donor] ??= [];
        acc[donor].push(donation);
        return acc;
      }, {});

      children.push({
        id: party[PartyField.Id],
        name: party[PartyField.Short],
        children: Object.entries(donationByDonor).map(
          ([donor, donorDonations]) => ({
            id: donor,
            name: donor,
            value: donorDonations.reduce(
              (sum, donation) => sum + donation[DonationField.Amount],
              0,
            ),
            itemStyle: {
              color: typeColor,
            },
            label: {
              position: "insideTopLeft",
              formatter(params) {
                return `{name|${donor}}\n{value|${formatCountryCurrency(locale, params.value as number, country)}}`;
              },
              rich: createLeafLabelRich(),
            },
          }),
        ),
        itemStyle: {
          borderRadius: 2,
        },
        label: {
          position: "insideTopLeft",
          formatter(params) {
            return (
              (hasPartyLabel ? `{name|${party[PartyField.Short]}}\n` : "") +
              `{value|${formatCountryCurrency(locale, params.value as number, country)}}`
            );
          },
          rich: createLeafLabelRich(),
        },
        tooltip: {
          show: true,
          formatter: (params: unknown) => {
            const typed = params as TreemapTreeParams;
            if (typed.treeAncestors?.length !== 3) return "";
            return renderPartyValueTooltip(
              party[PartyField.Color],
              party[PartyField.Short],
              formatCountryCurrency(locale, typed.value as number, country),
            );
          },
        },
      } as TreemapSeriesNodeItemOption);
    }

    treemapData.push({
      id: `${donorType}`,
      name: `${donorType}`,
      value: donationsForType!.reduce(
        (sum, donation) => sum + donation[DonationField.Amount],
        0,
      ),
      upperLabel: UPPER_LABEL_CONFIG,
      itemStyle: {
        borderRadius: 2,
        borderWidth: 3,
        gapWidth: 2,
        borderColor: treemapBorderColor,
      },
      children,
    });
  }

  const option: EChartsOption = {
    backgroundColor,
    tooltip: {
      confine: true,
      show: true,
      formatter: (params) => {
        if (Array.isArray(params)) return "";
        const typed = params as unknown as TreemapTreeParams;
        const ancestors = typed.treeAncestors ?? [];

        if (ancestors.length === 2) {
          const categoryName = formatDonorType(Number(typed.name) as DonorType);
          return renderLabelValueTooltip(
            categoryName,
            formatCountryCurrency(locale, typed.value as number, country),
          );
        }

        if (ancestors.length === 4) {
          return renderLabelValueTooltip(
            typed.name ?? "",
            formatCountryCurrency(locale, typed.value as number, country),
          );
        }

        return "";
      },
    },
    series: createBaseTreemapSeries({
      name: seriesName,
      isMobile,
      data: treemapData,
      label: {
        position: "insideTopLeft",
        formatter(params) {
          const typed = params as unknown as TreemapTreeParams;
          if ((typed.treeAncestors?.length ?? 0) !== 2) return "";
          const categoryName = formatDonorType(Number(typed.name) as DonorType);
          return `{name|${categoryName}} {value|${formatCountryCurrency(locale, typed.value as number, country)}}`;
        },
        rich: ROOT_LABEL_RICH,
      },
    }),
  };

  return { option, years: scope.years };
}

export interface PartySharesTreemapInput {
  partySums: Record<string, number>;
  partiesMap: Record<ReceiverId, Party>;
  country: CountryConfig;
  locale: BrowserBasedLocale;
  backgroundColor: string;
  isMobile: boolean;
}

export function buildPartySharesTreemapOption({
  partySums,
  partiesMap,
  country,
  locale,
  backgroundColor,
  isMobile,
}: PartySharesTreemapInput): EChartsOption {
  const treemapData: TreemapSeriesNodeItemOption[] = Object.entries(
    partySums,
  ).map(([partyId, sum]) => {
    const party = partiesMap[partyId as ReceiverId];
    const textBorderColor = `color-mix(in srgb, ${party[PartyField.Color]} 40%, black)`;
    return {
      id: party[PartyField.Id],
      name: party[PartyField.Short],
      value: sum,
      colorSaturation: [0.35, 0.5],
      itemStyle: {
        color: party[PartyField.Color],
        borderRadius: 4,
      },
      label: {
        position: "insideTopLeft",
        formatter(params) {
          const typed = params as unknown as TreemapTreeParams;
          if ((typed.treeAncestors?.length ?? 0) !== 2) return "";

          return `{name|${typed.name ?? ""}}\n{value|${formatCountryCurrency(locale, typed.value as number, country)}}`;
        },
        rich: createLeafLabelRich(textBorderColor, true),
      },
    };
  });

  return {
    grid: {
      top: "20px",
      bottom: "60px",
    },
    backgroundColor,
    tooltip: {
      confine: true,
      trigger: "item",
      valueFormatter: (value) =>
        formatCountryCurrency(locale, value as number, country),
    },
    series: [
      createBaseTreemapSeries({
        isMobile,
        gapWidth: 5,
        data: treemapData,
        label: {
          position: "insideTopLeft",
          formatter: (params) => {
            return `{amount|${formatCountryCurrency(locale, params.value as number, country)}}`;
          },
          rich: {
            amount: {
              fontWeight: "bold",
              textBorderColor: "rgba(0,0,0,.5)",
              textBorderWidth: 3,
            },
          },
        },
      }),
    ],
  };
}
