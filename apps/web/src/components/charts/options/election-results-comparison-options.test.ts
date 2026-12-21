import type { DonationVsVoteRow } from "@donationwatch/core/utils/election-results";
import type { ScatterSeriesOption } from "echarts";

import { describe, expect, it } from "vitest";

import {
  buildElectionResultsComparisonOption,
  electionResultsAxisMax,
} from "./election-results-comparison-options";
import { PARTIES_MAP, TEST_COUNTRY, TEST_LOCALE } from "./test-fixtures";

const COLORS = {
  label: "#09090b",
  axisLabel: "#71717b",
  splitLine: "#e4e4e7",
  parityLine: "#a1a1aa",
};

const LABELS = {
  donationShareSeries: "Disclosed donations (%)",
  voteShareSeries: "Vote share (%)",
  parity: "1:1 parity",
  seats: (count: number, formatted: string) =>
    count === 1 ? `${formatted} seat` : `${formatted} seats`,
  noSeats: "no seats",
};

const ROWS: DonationVsVoteRow[] = [
  {
    partyId: "CDU",
    donationSum: 5_000_000,
    donationCount: 40,
    donationShare: 50,
    voteShare: 22.6,
    votes: 11_196_374,
    seats: 164,
    amountPerVote: 5_000_000 / 11_196_374,
  },
  {
    partyId: "FDP",
    donationSum: 3_000_000,
    donationCount: 25,
    donationShare: 30,
    voteShare: 4.3,
    votes: 2_148_757,
    seats: 0,
    amountPerVote: 3_000_000 / 2_148_757,
  },
];

describe("buildElectionResultsComparisonOption", () => {
  it("renders a parity scatter plot with shared X/Y bounds and 1:1 diagonal", () => {
    const option = buildElectionResultsComparisonOption({
      rows: ROWS,
      partiesMap: PARTIES_MAP,
      colors: COLORS,
      labels: LABELS,
      backgroundColor: "#fff",
      locale: TEST_LOCALE,
      country: TEST_COUNTRY,
      isMobile: false,
    });

    const xAxis = option.xAxis as { min: number; max: number; name: string };
    const yAxis = option.yAxis as { min: number; max: number; name: string };
    expect(xAxis.min).toBe(0);
    expect(yAxis.min).toBe(0);
    expect(xAxis.max).toBe(50);
    expect(yAxis.max).toBe(50);
    expect(xAxis.name).toBe("Vote share (%)");
    expect(yAxis.name).toBe("Disclosed donations (%)");

    const [scatterSeries] = option.series as ScatterSeriesOption[];
    expect(scatterSeries.type).toBe("scatter");
    expect(scatterSeries.data).toMatchObject([
      { name: "CDU", value: [22.6, 50] },
      { name: "FDP", value: [4.3, 30] },
    ]);
    expect(scatterSeries.markLine?.data).toEqual([
      [{ coord: [0, 0] }, { coord: [50, 50] }],
    ]);
  });

  it("renders tooltip details including seats and no-seats fallback", () => {
    const option = buildElectionResultsComparisonOption({
      rows: ROWS,
      partiesMap: PARTIES_MAP,
      colors: COLORS,
      labels: LABELS,
      backgroundColor: "#fff",
      locale: TEST_LOCALE,
      country: TEST_COUNTRY,
      isMobile: false,
    });
    const formatter = (
      option.tooltip as { formatter: (p: { dataIndex: number }) => string }
    ).formatter;

    const cduHtml = formatter({ dataIndex: 0 });
    expect(cduHtml).toContain("CDU");
    expect(cduHtml).toContain("50%");
    expect(cduHtml).toContain("22.6%");
    expect(cduHtml).toContain("164 seats");

    const fdpHtml = formatter({ dataIndex: 1 });
    expect(fdpHtml).toContain("FDP");
    expect(fdpHtml).toContain("30%");
    expect(fdpHtml).toContain("4.3%");
    expect(fdpHtml).toContain("no seats");
  });

  it("rounds shared axis max up to a multiple of 5 with a minimum of 10", () => {
    expect(electionResultsAxisMax([])).toBe(10);
    expect(electionResultsAxisMax(ROWS)).toBe(50);
    expect(
      electionResultsAxisMax([
        {
          partyId: "SPD",
          donationSum: 100,
          donationCount: 1,
          donationShare: 21.3,
          voteShare: 16.4,
        },
      ]),
    ).toBe(25);
  });
});
