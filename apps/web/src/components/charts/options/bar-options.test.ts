import type { BarSeriesOption } from "echarts";

import { PartyField } from "@donationwatch/core/types/party";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  buildDonationPerMonthBarOption,
  buildDonorReceiverHistogramOption,
} from "./bar-options";
import {
  PARTIES_MAP,
  PARTY_A,
  PARTY_B,
  PARTY_C,
  TEST_COUNTRY,
  TEST_LOCALE,
  makeTestDonation,
} from "./test-fixtures";

describe("bar option builders", () => {
  it("builds monthly stacked bar chart sorted by party total and fills all 12 months", () => {
    const donations = [
      makeTestDonation({
        id: "1",
        donor: "D1",
        receiver: PARTY_A[PartyField.Id],
        amount: 10000,
        date: "2024-02-10",
      }),
      makeTestDonation({
        id: "2",
        donor: "D2",
        receiver: PARTY_B[PartyField.Id],
        amount: 50000,
        date: "2024-02-15",
      }),
    ];

    const option = buildDonationPerMonthBarOption({
      donations,
      years: ["2024"],
      parties: [PARTY_A, PARTY_B],
      partiesMap: PARTIES_MAP,
      country: TEST_COUNTRY,
      locale: TEST_LOCALE,
      backgroundColor: "#ffffff",
      isMobile: false,
      isDark: false,
      resolution: "month",
    });

    const series = option.series as BarSeriesOption[];
    expect(series[0].name).toBe(PARTY_B[PartyField.Id]);
    expect(series[1].name).toBe(PARTY_A[PartyField.Id]);
    expect(series[0].data).toHaveLength(12);
  });

  it("throws when resolution is month and a donation has only a year date", () => {
    const donations = [
      makeTestDonation({
        id: "1",
        donor: "D1",
        receiver: PARTY_A[PartyField.Id],
        amount: 10000,
        date: "2024",
      }),
    ];

    expect(() =>
      buildDonationPerMonthBarOption({
        donations,
        years: ["2024"],
        parties: [PARTY_A],
        partiesMap: PARTIES_MAP,
        country: TEST_COUNTRY,
        locale: TEST_LOCALE,
        backgroundColor: "#ffffff",
        isMobile: false,
        isDark: false,
        resolution: "month",
      }),
    ).toThrow("Donation date is only year but resolution is month");
  });

  it("builds donor-receiver histogram with contiguous gap-filled buckets", () => {
    const donations = [
      makeTestDonation({
        id: "1",
        donor: "Donor1",
        receiver: PARTY_A[PartyField.Id],
        amount: 1000,
        date: "2024-01-01",
      }),
      makeTestDonation({
        id: "2",
        donor: "Donor2",
        receiver: PARTY_A[PartyField.Id],
        amount: 1000,
        date: "2024-01-02",
      }),
      makeTestDonation({
        id: "3",
        donor: "Donor2",
        receiver: PARTY_B[PartyField.Id],
        amount: 1000,
        date: "2024-01-03",
      }),
      makeTestDonation({
        id: "4",
        donor: "Donor2",
        receiver: PARTY_C[PartyField.Id],
        amount: 1000,
        date: "2024-01-04",
      }),
    ];

    const { buckets, years } = buildDonorReceiverHistogramOption({
      donations,
      partiesMap: PARTIES_MAP,
      locale: TEST_LOCALE,
      backgroundColor: "#ffffff",
      isDark: false,
      seriesName: "Years",
      formatTooltip: (donors, parties) => `${donors} donors -> ${parties}`,
    });

    expect(years).toEqual(["2024"]);
    expect(buckets).toEqual([
      { receiversCount: 1, donorCount: 1 },
      { receiversCount: 2, donorCount: 0 },
      { receiversCount: 3, donorCount: 1 },
    ]);
  });
});

describe("bar tooltip dates", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("labels each bar with its own month west of UTC", () => {
    vi.stubEnv("TZ", "America/Los_Angeles");
    const option = buildDonationPerMonthBarOption({
      donations: [
        makeTestDonation({
          id: "1",
          donor: "D1",
          receiver: PARTY_A[PartyField.Id],
          amount: 10000,
          date: "2024-02-10",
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
      resolution: "month",
    });

    const [series] = option.series as BarSeriesOption[];
    const february = (series.data as [Date, number][]).find(
      ([, sum]) => sum > 0,
    )!;
    const tooltip = option.tooltip as {
      formatter: (params: unknown[]) => string;
    };
    const html = tooltip.formatter([
      {
        value: february,
        data: february,
        seriesName: PARTY_A[PartyField.Id],
        marker: "",
      },
    ]);

    expect(html).toContain("February 2024");
  });
});
