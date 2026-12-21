import type { ElectionCycle } from "@donationwatch/core/utils/election-cycles";
import type { LineSeriesOption } from "echarts";

import { describe, expect, it } from "vitest";

import { buildElectionCycleOption } from "./election-cycle-options";
import { TEST_COUNTRY, TEST_LOCALE } from "./test-fixtures";

const cycle = (
  year: string,
  sum: number,
  isCurrent = false,
): ElectionCycle => ({
  election: new Date(`${year}-09-01`).getTime(),
  year,
  isCurrent,
  isElectionEstimated: isCurrent,
  lengthDays: 1461,
  points: [
    [400, sum / 2],
    [10, sum],
  ],
  sum,
});

const COLORS = {
  latest: "#4338ca",
  current: "#ec003f",
  older: ["#d4d4d8", "#9f9fa9", "#71717b"],
  axisLabel: "#71717b",
  splitLine: "#e4e4e7",
  finalStretch: "rgba(67, 56, 202, 0.06)",
};

const LABELS = {
  cycle: (year: string) => `${year} election`,
  current: "This cycle so far",
  electionDay: "Election day",
  yearsBefore: (years: number) => `${years} yrs before`,
  daysBefore: (days: number) => `${days} days before`,
  byThen: "By then",
  wholeCycle: "Whole cycle",
  finalStretchColumn: "Final 90 days",
  finalStretch: (sum: string, year: string) => `Final: ${sum} in ${year}`,
};

const options = (cycles: ElectionCycle[], isMobile = false) => ({
  cycles,
  colors: COLORS,
  labels: LABELS,
  backgroundColor: "#fff",
  locale: TEST_LOCALE,
  country: TEST_COUNTRY,
  isMobile,
});

const build = (cycles: ElectionCycle[], isMobile = false) =>
  buildElectionCycleOption(options(cycles, isMobile));

interface Tooltip {
  formatter: (p: { axisValue: number }[]) => string;
}

const tooltipHtml = (cycles: ElectionCycle[], days: number, isMobile = false) =>
  (build(cycles, isMobile).tooltip as unknown as Tooltip).formatter([
    { axisValue: days },
  ]);

const strip = (html: string) => html.replaceAll(/<[^>]+>/g, "");

const headers = (html: string) =>
  [...html.matchAll(/<th[^>]*>(.*?)<\/th>/g)].map((m) => m[1]).filter(Boolean);

const rows = (html: string) =>
  [...html.matchAll(/<tr>(<td.*?)<\/tr>/g)].map((m) =>
    [...m[1].matchAll(/<td[^>]*>(.*?)<\/td>/g)].map((c) => strip(c[1])),
  );

describe("buildElectionCycleOption", () => {
  const cycles = [
    cycle("2013", 100),
    cycle("2017", 200),
    cycle("2021", 300),
    cycle("2025", 50, true),
  ];

  it("colors the latest, current and older cycles", () => {
    const series = build(cycles).series as LineSeriesOption[];

    expect(series.map((s) => [s.name, s.color])).toEqual([
      ["2013 election", "#9f9fa9"],
      ["2017 election", "#71717b"],
      ["2021 election", "#4338ca"],
      ["This cycle so far", "#ec003f"],
    ]);
  });

  it("shades the final stretch of the latest completed cycle only", () => {
    const series = build(cycles).series as LineSeriesOption[];

    expect(series.filter((s) => s.markArea).map((s) => s.id)).toEqual(["2021"]);
    const label = series[2].markArea?.label as { formatter: string };
    expect(label.formatter).toBe("Final: €150 in 2021");
  });

  it("compares every cycle at the hovered day in the tooltip", () => {
    const html = tooltipHtml(cycles, 200.4);

    expect((build(cycles).tooltip as { trigger: string }).trigger).toBe("axis");
    expect(html).toContain(">200 days before<");
    expect(headers(html)).toEqual(["By then", "Whole cycle", "Final 90 days"]);
    expect(rows(html)).toEqual([
      ["This cycle so far", "€25", "–", "–"],
      ["2021 election", "€150", "€300", "€150"],
      ["2017 election", "€100", "€200", "€100"],
      ["2013 election", "€50", "€100", "€50"],
    ]);
  });

  it("drops the whole-cycle column and shortens cycle labels on mobile", () => {
    const html = tooltipHtml(cycles, 200, true);

    expect(headers(html)).toEqual(["By then", "Final 90 days"]);
    expect(rows(html)[1]).toEqual(["2021", "€150", "€150"]);
  });

  it("leaves the current cycle blank for days still ahead", () => {
    const html = tooltipHtml(cycles, 0);

    expect(html).toContain(">Election day<");
    expect(rows(html)[0]).toEqual(["This cycle so far", "–", "–", "–"]);
  });

  it("escapes translated labels", () => {
    const html = buildElectionCycleOption({
      ...options(cycles),
      labels: { ...LABELS, byThen: "<i>By then</i>" },
    });
    const formatter = (html.tooltip as unknown as Tooltip).formatter;

    expect(formatter([{ axisValue: 10 }])).toContain("&lt;i&gt;By then");
  });

  it("swaps end labels for a legend on mobile", () => {
    const option = build(cycles, true);
    const series = option.series as LineSeriesOption[];

    expect(option.legend).toBeDefined();
    const axis = option.xAxis as {
      axisLabel: { formatter: (v: number) => string };
    };
    expect(axis.axisLabel.formatter(365)).toBe("");
    expect(axis.axisLabel.formatter(730)).toBe("2 yrs before");
    expect(series.every((s) => s.endLabel?.show === false)).toBe(true);
  });

  it("labels the x axis in whole years before election day", () => {
    const axis = build(cycles).xAxis as {
      max: number;
      axisLabel: { formatter: (v: number) => string };
    };

    expect(axis.max).toBe(1461);
    expect(axis.axisLabel.formatter(0)).toBe("Election day");
    expect(axis.axisLabel.formatter(730)).toBe("2 yrs before");
    expect(axis.axisLabel.formatter(1461)).toBe("");
  });

  it("shows each cycle's vote share inline on both desktop and mobile", () => {
    const desktopOption = buildElectionCycleOption({
      ...options(cycles),
      electionResultsByYear: {
        "2021": { voteShare: 25.7, seats: 206 },
        "2017": { voteShare: 20.5, seats: 153 },
      },
    });
    const desktopHtml = (desktopOption.tooltip as unknown as Tooltip).formatter(
      [{ axisValue: 200 }],
    );

    expect(headers(desktopHtml)).toEqual([
      "By then",
      "Whole cycle",
      "Final 90 days",
    ]);
    expect(rows(desktopHtml)).toEqual([
      ["This cycle so far", "€25", "–", "–"],
      ["2021 election25.7%", "€150", "€300", "€150"],
      ["2017 election20.5%", "€100", "€200", "€100"],
      ["2013 election", "€50", "€100", "€50"],
    ]);

    const mobileOption = buildElectionCycleOption({
      ...options(cycles, true),
      electionResultsByYear: {
        "2021": { voteShare: 25.7, seats: 206 },
      },
    });
    const mobileHtml = (mobileOption.tooltip as unknown as Tooltip).formatter([
      { axisValue: 200 },
    ]);

    expect(headers(mobileHtml)).toEqual(["By then", "Final 90 days"]);
    expect(rows(mobileHtml)[1]).toEqual(["202125.7%", "€150", "€150"]);
  });
});
