import type { BarSeriesOption } from "echarts";

import { DonationType } from "@donationwatch/core/types/donation";
import { PartyField } from "@donationwatch/core/types/party";
import { ANONYMIZED_DONOR_KEYWORD } from "@donationwatch/core/utils/config";
import { describe, expect, it } from "vitest";

import {
  buildDonorChurnOption,
  computeDonorChurn,
  summarizeDonorChurn,
} from "./donor-churn-options";
import {
  PARTY_A,
  TEST_COUNTRY,
  TEST_LOCALE,
  makeTestDonation,
} from "./test-fixtures";

const receiver = PARTY_A[PartyField.Id];
const donation = (id: string, donor: string, date: string, amount = 1000) =>
  makeTestDonation({ id, donor, receiver, amount, date });

const LABELS = {
  new: "New",
  stayed: "Stayed",
  cameBack: "Came back",
  lost: "Lost",
  incompleteYear: "year not complete",
  netChange: (_net: number, formattedNet: string) =>
    `Net change: ${formattedNet}`,
  lostSum: (sum: string) => `${sum} the year before`,
};
const COLORS = {
  new: "#4f39f6",
  stayed: "#71717b",
  cameBack: "#a3b3ff",
  lost: "#d4d4d8",
};

describe("computeDonorChurn", () => {
  it("sorts donors into new, stayed, came back and lost", () => {
    const rows = computeDonorChurn(
      [
        donation("1", "A", "2022-01-01", 100),
        donation("2", "B", "2022-02-01", 200),
        donation("3", "A", "2023-01-01", 300),
        donation("4", "C", "2023-03-01", 400),
        // B skipped 2023 and comes back in 2024
        donation("5", "B", "2024-01-01", 500),
      ],
      "2030",
    );

    expect(rows.map((r) => r.year)).toEqual(["2022", "2023", "2024"]);
    expect(rows[0]).toMatchObject({
      newCount: 2,
      stayedCount: 0,
      lostCount: 0,
    });
    expect(rows[1]).toMatchObject({
      newCount: 1,
      newSum: 400,
      stayedCount: 1,
      stayedSum: 300,
      cameBackCount: 0,
      lostCount: 1,
      lostSum: 200,
      biggestNew: { name: "C", sum: 400 },
      biggestLost: { name: "B", sum: 200 },
    });
    expect(rows[2]).toMatchObject({
      newCount: 0,
      stayedCount: 0,
      cameBackCount: 1,
      cameBackSum: 500,
      lostCount: 2,
    });

    const summary = summarizeDonorChurn(rows);
    expect(summary).toMatchObject({
      firstYear: "2022",
      comparableYearCount: 2,
      totalNew: 3,
      totalCameBack: 1,
      stayedCount: 1,
      couldStayCount: 4,
    });
  });

  it("adds up from one year to the next", () => {
    const rows = computeDonorChurn(
      [
        donation("1", "A", "2020-01-01"),
        donation("2", "B", "2020-01-01"),
        donation("3", "C", "2020-01-01"),
        donation("4", "A", "2021-01-01"),
        donation("5", "D", "2021-01-01"),
        donation("6", "B", "2022-01-01"),
        donation("7", "D", "2022-01-01"),
        donation("8", "E", "2022-01-01"),
      ],
      "2030",
    );

    for (const [i, r] of rows.entries()) {
      const prev = rows[i - 1];
      if (!prev) continue;
      const prevDonors = prev.newCount + prev.stayedCount + prev.cameBackCount;
      expect(r.stayedCount + r.lostCount).toBe(prevDonors);
    }
  });

  it("adds a row for a calendar year without donors", () => {
    const rows = computeDonorChurn(
      [donation("1", "A", "2020-01-01"), donation("2", "A", "2022-01-01")],
      "2030",
    );

    expect(rows.map((r) => r.year)).toEqual(["2020", "2021", "2022"]);
    expect(rows[1]).toMatchObject({ lostCount: 1 });
    expect(rows[2]).toMatchObject({ cameBackCount: 1, stayedCount: 0 });
  });

  it("leaves out state funding and anonymized donations, and marks the current year as partial", () => {
    const rows = computeDonorChurn(
      [
        donation("1", "A", "2024-01-01"),
        donation("2", ANONYMIZED_DONOR_KEYWORD, "2024-05-01"),
        makeTestDonation({
          id: "3",
          donor: "House of Commons",
          receiver,
          amount: 1_000_000,
          date: "2025-01-01",
          donationType: DonationType.PublicFunds,
        }),
        donation("4", "A", "2025-02-01"),
      ],
      "2025",
    );

    expect(rows[0]).toMatchObject({ newCount: 1, isPartial: false });
    expect(rows[1]).toMatchObject({
      newCount: 0,
      stayedCount: 1,
      isPartial: true,
    });
  });
});

describe("buildDonorChurnOption", () => {
  it("stacks stayed on the zero line, then came back and new, and lost below", () => {
    const rows = computeDonorChurn(
      [
        donation("1", "A", "2022-01-01"),
        donation("2", "B", "2023-01-01"),
        donation("3", "A", "2024-01-01"),
      ],
      "2030",
    );
    const option = buildDonorChurnOption({
      rows,
      colors: COLORS,
      labels: LABELS,
      backgroundColor: "#fff",
      locale: TEST_LOCALE,
      country: TEST_COUNTRY,
      isMobile: false,
    });
    const series = option.series as BarSeriesOption[];

    expect(series.map((s) => s.name)).toEqual([
      "Stayed",
      "Came back",
      "New",
      "Lost",
    ]);
    expect(series[3].data).toEqual([
      { value: null, itemStyle: undefined },
      { value: -1, itemStyle: undefined },
      { value: -1, itemStyle: undefined },
    ]);

    // In 2024: 0 new, 1 came back (A), 1 lost (B) => net change is 0, not -1
    const formatter = (
      option.tooltip as { formatter: (params: { dataIndex: number }) => string }
    ).formatter;
    expect(formatter({ dataIndex: 2 })).toContain("Net change: 0");
  });

  it("hatches lost bars and excludes preliminary years from complete summary stats", () => {
    const rows = computeDonorChurn(
      [
        donation("1", "A", "2023-01-01"),
        donation("2", "A", "2024-01-01"),
        donation("3", "B", "2024-02-01"),
        donation("4", "C", "2025-01-01"),
        donation("5", "C", "2026-01-01"),
      ],
      "2026",
      "2025",
    );

    expect(rows.map((r) => [r.year, r.isPartial, r.isInProgress])).toEqual([
      ["2023", false, false],
      ["2024", false, false],
      ["2025", true, false],
      ["2026", true, true],
    ]);

    const summary = summarizeDonorChurn(rows);
    expect(summary?.lastComplete?.year).toBe("2024");
    expect(summary?.partialYear).toBe("2026");

    const option = buildDonorChurnOption({
      rows,
      colors: COLORS,
      labels: LABELS,
      backgroundColor: "#fff",
      locale: TEST_LOCALE,
      country: TEST_COUNTRY,
      isMobile: false,
    });
    const lostData = (option.series as BarSeriesOption[])[3].data as {
      value: number | null;
      itemStyle?: { decal?: unknown };
    }[];

    expect(lostData[1].itemStyle).toBeUndefined();
    expect(lostData[2].itemStyle?.decal).toBeDefined();
    expect(lostData[3].itemStyle?.decal).toBeDefined();
  });
});
