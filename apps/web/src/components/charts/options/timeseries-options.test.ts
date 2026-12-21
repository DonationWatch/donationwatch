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
  donationDatePosition,
} from "./timeseries-options";

describe("timeseries option builders", () => {
  const fixedNow = new Date("2025-06-01T00:00:00Z").getTime();

  it("accumulates same-day donations and puts year-only donations on December 31", () => {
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

    const { option, yearOnlyDonationCount, yearOnlyDonationSum } =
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

    expect(yearOnlyDonationCount).toBe(1);
    expect(yearOnlyDonationSum).toBe(5000);

    const series = option.series as LineSeriesOption[];
    // [minX, 0], [2024-02-01, 25000], [2024-05-01, 45000],
    // [2024-12-31, 50000, "2024"], [maxX, 50000]
    expect(series[0].data).toEqual([
      [new Date("2024").getTime(), 0],
      [new Date("2024-02-01").getTime(), 25000, "2024-02-01"],
      [new Date("2024-05-01").getTime(), 45000, "2024-05-01"],
      [new Date("2024-12-31").getTime(), 50000, "2024"],
      [new Date("2025").getTime(), 50000],
    ]);
  });

  it("stacks year-only donations of a donor with dated donations at the year end", () => {
    const donations = [
      makeTestDonation({
        id: "1",
        receiver: PARTY_A[PartyField.Id],
        amount: 30000,
        date: "2023",
      }),
      makeTestDonation({
        id: "2",
        receiver: PARTY_A[PartyField.Id],
        amount: 60000,
        date: "2023-06-01",
      }),
      makeTestDonation({
        id: "3",
        receiver: PARTY_B[PartyField.Id],
        amount: 20000,
        date: "2024",
      }),
    ];

    const { option, yearOnlyDonationCount, yearOnlyDonationSum } =
      buildDonationStackedTimeseriesOption({
        donations,
        years: ["2023", "2024"],
        parties: [PARTY_A, PARTY_B],
        partiesMap: PARTIES_MAP,
        country: TEST_COUNTRY,
        locale: TEST_LOCALE,
        backgroundColor: "#ffffff",
        isMobile: false,
        isDark: false,
        now: fixedNow,
        formatYearOnly: (year) => `${year} (no exact date)`,
      });

    expect(yearOnlyDonationCount).toBe(2);
    expect(yearOnlyDonationSum).toBe(50000);

    const series = option.series as LineSeriesOption[];
    // The dated June donation comes first, although "2023" sorts before it.
    expect(series[0].data).toEqual([
      [new Date("2023").getTime(), 0],
      [new Date("2023-06-01").getTime(), 60000, "2023-06-01"],
      [new Date("2023-12-31").getTime(), 90000, "2023"],
      [new Date("2024-12-31").getTime(), 90000, "2024"],
      [new Date("2025").getTime(), 90000],
    ]);
    expect((series[1].data as unknown[]).at(-2)).toEqual([
      new Date("2024-12-31").getTime(),
      20000,
      "2024",
    ]);

    const tooltip = option.tooltip as {
      formatter: (params: unknown[]) => string;
    };
    const dec31 = new Date("2023-12-31").getTime();
    const html = tooltip.formatter([
      {
        value: [dec31, 90000, "2023"],
        data: [dec31, 90000, "2023"],
        seriesIndex: 0,
        dataIndex: 2,
        seriesName: PARTY_A[PartyField.Id],
        marker: "",
      },
    ]);
    expect(html).toContain("2023 (no exact date)");
    expect(html).not.toContain("December");
  });

  it("puts a year-only donation of the current year on today at the latest", () => {
    expect(donationDatePosition("2025", fixedNow)).toBe(fixedNow);
    expect(donationDatePosition("2024", fixedNow)).toBe(
      new Date("2024-12-31").getTime(),
    );
    expect(donationDatePosition("2024-03-01", fixedNow)).toBe(
      new Date("2024-03-01").getTime(),
    );
  });

  it("coalesces a dated December 31 donation and a year-only donation onto one x position", () => {
    const donations = [
      makeTestDonation({
        id: "1",
        receiver: PARTY_A[PartyField.Id],
        amount: 10000,
        date: "2024-12-31",
      }),
      makeTestDonation({
        id: "2",
        receiver: PARTY_B[PartyField.Id],
        amount: 20000,
        date: "2024",
      }),
    ];

    const { option, yearOnlyDonationCount, yearOnlyDonationSum } =
      buildDonationStackedTimeseriesOption({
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

    expect(yearOnlyDonationCount).toBe(1);
    expect(yearOnlyDonationSum).toBe(20000);

    const series = option.series as LineSeriesOption[];
    const dec31 = new Date("2024-12-31").getTime();
    expect(series[0].data).toEqual([
      [new Date("2024").getTime(), 0],
      [dec31, 10000, "2024-12-31"],
      [new Date("2025").getTime(), 10000],
    ]);
    expect(series[1].data).toEqual([
      [new Date("2024").getTime(), 0],
      [dec31, 20000, "2024-12-31"],
      [new Date("2025").getTime(), 20000],
    ]);

    const symbolSizeB = series[1].symbolSize as (
      val: [number, number, string?],
    ) => number;
    expect(symbolSizeB([dec31, 20000, "2024-12-31"])).toBe(10);
  });

  it("keeps tooltip and symbol when an ongoing-year step lands on exact midnight UTC", () => {
    const midnightNow = new Date("2025-06-01T00:00:00Z").getTime();
    const { option } = buildDonationSumTimeseriesOption({
      donations: [
        makeTestDonation({
          id: "1",
          receiver: PARTY_A[PartyField.Id],
          amount: 15000,
          date: "2025",
        }),
      ],
      years: ["2025"],
      parties: [PARTY_A],
      partiesMap: PARTIES_MAP,
      country: TEST_COUNTRY,
      locale: TEST_LOCALE,
      backgroundColor: "#ffffff",
      isMobile: false,
      isDark: false,
      now: midnightNow,
      formatYearOnly: (year) => `${year} · no exact date`,
    });

    const series = option.series as LineSeriesOption[];
    const symbolSize = series[0].symbolSize as (
      val: [number, number, string?],
    ) => number;
    expect(symbolSize([midnightNow, 15000, "2025"])).toBe(10);
    expect(symbolSize([midnightNow, 15000])).toBe(0);

    const tooltip = option.tooltip as {
      formatter: (params: unknown[]) => string;
    };
    const html = tooltip.formatter([
      {
        value: [midnightNow, 15000, "2025"],
        data: [midnightNow, 15000, "2025"],
        seriesIndex: 0,
        dataIndex: 1,
        seriesName: PARTY_A[PartyField.Id],
        marker: "",
      },
    ]);
    expect(html).toContain("2025 · no exact date");
    // Padding point without dateStr stays hidden
    expect(
      tooltip.formatter([
        {
          value: [midnightNow, 15000],
          data: [midnightNow, 15000],
          seriesIndex: 0,
          dataIndex: 2,
          seriesName: PARTY_A[PartyField.Id],
          marker: "",
        },
      ]),
    ).toBe("");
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

    const { option } = buildDonationStackedTimeseriesOption({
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
