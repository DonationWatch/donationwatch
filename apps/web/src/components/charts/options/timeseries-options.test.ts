import type { LineSeriesOption } from "echarts";

import { PartyField } from "@donationwatch/core/types/party";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  PARTIES_MAP,
  PARTY_A,
  PARTY_B,
  TEST_COUNTRY,
  TEST_LOCALE,
  makeTestDonation,
} from "./test-fixtures";
import {
  buildDonationStackedTimeseriesOption,
  buildDonationSumTimeseriesOption,
} from "./timeseries-options";

describe("timeseries option builders", () => {
  const fixedNow = new Date("2025-06-01T00:00:00Z").getTime();

  it("accumulates same-day donations and tracks omitted year-only donations", () => {
    const donations = [
      makeTestDonation({
        id: "1",
        receiver: PARTY_A[PartyField.Id],
        amount: 10000,
        date: "2024-02-01",
      }),
      makeTestDonation({
        id: "2",
        receiver: PARTY_A[PartyField.Id],
        amount: 15000,
        date: "2024-02-01",
      }),
      makeTestDonation({
        id: "3",
        receiver: PARTY_A[PartyField.Id],
        amount: 20000,
        date: "2024-05-01",
      }),
      makeTestDonation({
        id: "4",
        receiver: PARTY_A[PartyField.Id],
        amount: 5000,
        date: "2024",
      }),
    ];

    const { option, filteredYearDonationCount, filteredYearDonationSum } =
      buildDonationSumTimeseriesOption({
        donations,
        years: ["2024"],
        parties: [PARTY_A],
        partiesMap: PARTIES_MAP,
        country: TEST_COUNTRY,
        locale: TEST_LOCALE,
        backgroundColor: "#ffffff",
        isMobile: false,
        isDark: false,
        now: fixedNow,
      });

    expect(filteredYearDonationCount).toBe(1);
    expect(filteredYearDonationSum).toBe(5000);

    const series = option.series as LineSeriesOption[];
    const partyASeries = series[0];
    // [minX, 0], [2024-02-01, 25000], [2024-05-01, 45000], [maxX, 45000]
    expect(partyASeries.data).toHaveLength(4);
    expect((partyASeries.data![1] as [Date, number, string])[1]).toBe(25000);
    expect((partyASeries.data![2] as [Date, number, string])[1]).toBe(45000);
  });

  it("shows symbols only on dates where the party actually received a donation in stacked timeseries", () => {
    const donations = [
      makeTestDonation({
        id: "1",
        receiver: PARTY_A[PartyField.Id],
        amount: 10000,
        date: "2024-02-01",
      }),
      makeTestDonation({
        id: "2",
        receiver: PARTY_B[PartyField.Id],
        amount: 20000,
        date: "2024-03-01",
      }),
    ];

    const option = buildDonationStackedTimeseriesOption({
      donations,
      years: ["2024"],
      parties: [PARTY_A, PARTY_B],
      partiesMap: PARTIES_MAP,
      country: TEST_COUNTRY,
      locale: TEST_LOCALE,
      backgroundColor: "#ffffff",
      isMobile: false,
      isDark: false,
      now: fixedNow,
    });

    const series = option.series as LineSeriesOption[];
    const partyASeries = series[0];
    const partyBSeries = series[1];

    const symbolSizeA = partyASeries.symbolSize as (
      val: [number, number, string?],
    ) => number;
    const symbolSizeB = partyBSeries.symbolSize as (
      val: [number, number, string?],
    ) => number;

    const febTs = new Date("2024-02-01").getTime();
    const marTs = new Date("2024-03-01").getTime();
    const maxX = new Date("2025").getTime();

    expect(symbolSizeA([febTs, 10000, "2024-02-01"])).toBe(10);
    expect(symbolSizeA([marTs, 10000, "2024-03-01"])).toBe(0);
    expect(symbolSizeA([maxX, 10000])).toBe(0);
    expect(symbolSizeA([febTs, 0, "2024-02-01"])).toBe(0);

    expect(symbolSizeB([febTs, 0, "2024-02-01"])).toBe(0);
    expect(symbolSizeB([marTs, 20000, "2024-03-01"])).toBe(10);
  });
});

describe("timeseries date labels west of UTC", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("formats tooltip, axis pointer, and dataZoom labels by UTC calendar day", () => {
    vi.stubEnv("TZ", "America/Los_Angeles");
    const fixedNow = new Date("2025-06-01T00:00:00Z").getTime();
    const { option } = buildDonationSumTimeseriesOption({
      donations: [
        makeTestDonation({
          id: "1",
          receiver: PARTY_A[PartyField.Id],
          amount: 10000,
          date: "2024-03-01",
        }),
      ],
      years: ["2024"],
      parties: [PARTY_A],
      partiesMap: PARTIES_MAP,
      country: TEST_COUNTRY,
      locale: TEST_LOCALE,
      backgroundColor: "#ffffff",
      isMobile: false,
      isDark: false,
      now: fixedNow,
    });

    const marchTs = new Date("2024-03-01").getTime();

    const tooltip = option.tooltip as {
      formatter: (params: unknown[]) => string;
      axisPointer: {
        label: {
          formatter: (params: {
            axisDimension: string;
            value: number;
          }) => string;
        };
      };
    };
    const html = tooltip.formatter([
      {
        value: [marchTs, 10000, "2024-03-01"],
        data: [marchTs, 10000, "2024-03-01"],
        seriesIndex: 0,
        dataIndex: 1,
        seriesName: PARTY_A[PartyField.Id],
        marker: "",
      },
    ]);
    expect(html).toContain("March 1, 2024");
    expect(
      tooltip.axisPointer.label.formatter({
        axisDimension: "x",
        value: marchTs,
      }),
    ).toBe("March 2024");

    const dataZoom = option.dataZoom as Array<{
      id?: string;
      labelFormatter?: (value: number) => string;
    }>;
    const slider = dataZoom.find((z) => z.id === "dataZoomX")!;
    expect(slider.labelFormatter!(marchTs)).toBe("03/01/24");
  });
});
