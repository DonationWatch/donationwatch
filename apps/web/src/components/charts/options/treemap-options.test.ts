import type { TreemapSeriesOption } from "echarts";
import type { TreemapSeriesNodeItemOption } from "echarts/types/src/chart/treemap/TreemapSeries.js";

import { DonationType } from "@donationwatch/core/types/donation";
import { DonorType } from "@donationwatch/core/types/donor";
import { PartyField } from "@donationwatch/core/types/party";
import { donorTypeColor } from "@donationwatch/core/utils/color";
import { describe, expect, it } from "vitest";

import {
  PARTIES_MAP,
  PARTY_A,
  PARTY_B,
  TEST_COUNTRY,
  TEST_LOCALE,
  assertBalancedDivs,
  makeTestDonation,
} from "./test-fixtures";
import {
  buildDonationTypesTreemapOption,
  buildDonationYearsTreemapOption,
  buildDonorTypesTreemapOption,
  buildPartySharesTreemapOption,
} from "./treemap-options";

describe("treemap option builders", () => {
  const donations = [
    makeTestDonation({
      id: "1",
      donor: "Alice",
      receiver: PARTY_A[PartyField.Id],
      amount: 50000,
      date: "2024-03-01",
      donorType: DonorType.Individual,
      donationType: DonationType.Money,
    }),
    makeTestDonation({
      id: "2",
      donor: "Alice",
      receiver: PARTY_B[PartyField.Id],
      amount: 25000,
      date: "2024-06-15",
      donorType: DonorType.Individual,
      donationType: DonationType.PropertyOrService,
    }),
    makeTestDonation({
      id: "3",
      donor: "Acme GmbH",
      receiver: PARTY_A[PartyField.Id],
      amount: 100000,
      date: "2025-01-10",
      donorType: DonorType.Company,
    }),
  ];

  it("builds donation-years treemap with inferred scope and balanced party tooltip HTML", () => {
    const { option, years, hasPartyLabel } = buildDonationYearsTreemapOption({
      donations,
      partiesMap: PARTIES_MAP,
      country: TEST_COUNTRY,
      locale: TEST_LOCALE,
      backgroundColor: "#ffffff",
      treemapBorderColor: "#000000",
      isMobile: false,
      seriesName: "Years",
      formatDonorName: (name) => name,
    });

    expect(years).toEqual(["2024", "2025"]);
    expect(hasPartyLabel).toBe(true);

    const series = option.series as TreemapSeriesOption;
    const nodes = series.data as TreemapSeriesNodeItemOption[];
    expect(nodes).toHaveLength(2);

    const aliceNode = nodes.find((n) => n.id === "Alice");
    expect(aliceNode?.value).toBe(75000);
    expect(aliceNode?.children).toHaveLength(2);

    const partyChild = aliceNode?.children?.[0] as unknown as {
      tooltip?: { formatter: (params: unknown) => string };
    };
    const tooltipHtml = partyChild.tooltip!.formatter({
      value: 50000,
      treeAncestors: [{}, {}, {}],
    });
    assertBalancedDivs(tooltipHtml);
    expect(tooltipHtml).toContain("PA");
  });

  it("builds donation-types treemap sorted by total descending and defaults missing type to Money", () => {
    const { option } = buildDonationTypesTreemapOption({
      donations,
      partiesMap: PARTIES_MAP,
      country: TEST_COUNTRY,
      locale: TEST_LOCALE,
      backgroundColor: "#ffffff",
      treemapBorderColor: "#000000",
      isMobile: false,
      seriesName: "Years",
      formatDonorName: (name) => name,
      formatDonationType: (type) => `Type-${type}`,
    });

    const series = option.series as TreemapSeriesOption;
    const nodes = series.data as TreemapSeriesNodeItemOption[];
    expect(nodes.map((n) => [n.id, n.value])).toEqual([
      [`${DonationType.Money}`, 150000],
      [`${DonationType.PropertyOrService}`, 25000],
    ]);
  });

  it("places itemStyle on donor leaf nodes (not inside label) and renders balanced tooltips in donor-types treemap", () => {
    const { option } = buildDonorTypesTreemapOption({
      donations,
      partiesMap: PARTIES_MAP,
      country: TEST_COUNTRY,
      locale: TEST_LOCALE,
      backgroundColor: "#ffffff",
      treemapBorderColor: "#000000",
      isMobile: false,
      seriesName: "Years",
      formatDonorType: (type) => `DonorType-${type}`,
    });

    const series = option.series as TreemapSeriesOption;
    const typeNodes = series.data as TreemapSeriesNodeItemOption[];
    const individualNode = typeNodes.find(
      (n) => n.id === `${DonorType.Individual}`,
    );
    expect(individualNode).toBeDefined();

    const partyNode = individualNode?.children?.[0] as unknown as {
      children?: Array<{
        itemStyle?: { color?: string };
        label?: Record<string, unknown>;
      }>;
      tooltip?: { formatter: (params: unknown) => string };
    };
    const donorLeaf = partyNode?.children?.[0];

    expect(donorLeaf?.itemStyle?.color).toBe(
      donorTypeColor(DonorType.Individual),
    );
    expect(donorLeaf?.label).not.toHaveProperty("itemStyle");

    const partyTooltip = partyNode.tooltip!.formatter({
      value: 50000,
      treeAncestors: [{}, {}, {}],
    });
    assertBalancedDivs(partyTooltip);
    expect(partyTooltip).toContain("PA");
  });

  it("returns empty string (not debug 'aaa') for root node in party-shares treemap", () => {
    const option = buildPartySharesTreemapOption({
      partySums: {
        [PARTY_A[PartyField.Id]]: 150000,
        [PARTY_B[PartyField.Id]]: 25000,
      },
      partiesMap: PARTIES_MAP,
      country: TEST_COUNTRY,
      locale: TEST_LOCALE,
      backgroundColor: "#ffffff",
      isMobile: false,
    });

    const [series] = option.series as TreemapSeriesOption[];
    const firstNode = (series.data as TreemapSeriesNodeItemOption[])[0];
    const formatter = firstNode.label?.formatter as (params: unknown) => string;

    expect(formatter({ name: "PA", value: 150000, treeAncestors: [{}] })).toBe(
      "",
    );
    expect(
      formatter({ name: "PA", value: 150000, treeAncestors: [{}, {}] }),
    ).toContain("{name|PA}");
  });
});
