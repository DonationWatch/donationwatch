import { describe, expect, test } from "vitest";

import type { IsoDate } from "../types/brand";
import type { Donation, ReceiverId } from "../types/donation";

import { DonationField } from "../types/donation";
import {
  computeElectionCycles,
  cycleSumAt,
  finalStretchSum,
  summarizeElectionCycles,
} from "./election-cycles";

const donation = (date: string, amount: number): Donation => {
  const row: unknown[] = [];
  row[DonationField.DonorName] = "Donor";
  row[DonationField.Receiver] = "party" as ReceiverId;
  row[DonationField.Amount] = amount;
  row[DonationField.Date] = date;
  return row as unknown as Donation;
};

const country = (dates: IsoDate[], minYear = "2000") => ({
  markers: { label: "Election", dates },
  minYear,
});

const NOW = new Date("2026-06-01").getTime();
const NOW_2024 = new Date("2024-06-01").getTime();

describe("computeElectionCycles", () => {
  test("splits donations at each election and counts days before it", () => {
    const { cycles } = computeElectionCycles(
      [
        donation("2017-09-24", 50),
        donation("2021-09-16", 100),
        donation("2021-09-26", 200),
        donation("2021-09-27", 400),
      ],
      country(["2017-09-24", "2021-09-26"]),
      NOW_2024,
    );

    expect(cycles.map((c) => [c.year, c.isCurrent, c.sum])).toEqual([
      ["2017", false, 50],
      ["2021", false, 300],
      ["2025", true, 400],
    ]);
    expect(cycles[1].points).toEqual([
      [10, 100],
      [0, 300],
    ]);
  });

  test("ends the current cycle at the next scheduled election", () => {
    const { cycles } = computeElectionCycles(
      [donation("2024-01-01", 10)],
      country(["2021-09-26", "2027-03-07"]),
      NOW,
    );

    expect(cycles).toHaveLength(1);
    expect(cycles[0]).toMatchObject({
      year: "2027",
      isCurrent: true,
      isElectionEstimated: false,
    });
  });

  test("estimates the next election from the length of the last cycle", () => {
    const { cycles } = computeElectionCycles(
      [donation("2025-01-01", 10)],
      country(["2019-12-12", "2024-07-04"]),
      NOW,
    );

    expect(cycles[0]).toMatchObject({
      year: "2029",
      isCurrent: true,
      isElectionEstimated: true,
    });
  });

  test("drops cycles that start before the country's data", () => {
    const { cycles } = computeElectionCycles(
      [donation("2013-01-01", 10), donation("2017-01-01", 20)],
      country(["2013-09-22", "2017-09-24"], "2010"),
      NOW,
    );

    expect(cycles.map((c) => c.year)).toEqual(["2017"]);
  });

  test("leaves out and counts year-only donations", () => {
    const { cycles, yearOnlyCount } = computeElectionCycles(
      [donation("2020", 10), donation("2021-01-01", 20)],
      country(["2017-09-24", "2021-09-26"]),
      NOW,
    );

    expect(yearOnlyCount).toBe(1);
    expect(cycles.map((c) => c.sum)).toEqual([20]);
  });

  test("keeps the current cycle when the estimated next election is already past", () => {
    const { cycles } = computeElectionCycles(
      [
        donation("2017-09-24", 50),
        donation("2021-09-26", 100),
        donation("2023-01-01", 200),
      ],
      country(["2017-09-24", "2021-09-26"]),
      NOW,
    );

    // 2021 + one cycle is 2025, before NOW, so the estimate moves on a cycle
    expect(
      cycles.map((c) => [c.year, c.isCurrent, c.isElectionEstimated, c.sum]),
    ).toEqual([
      ["2017", false, false, 50],
      ["2021", false, false, 100],
      ["2029", true, true, 200],
    ]);
  });

  test("moves the estimate on when it falls exactly on now", () => {
    const { cycles } = computeElectionCycles(
      [donation("2021-09-26", 100), donation("2023-01-01", 200)],
      country(["2017-09-24", "2021-09-26"]),
      new Date("2025-09-28").getTime(),
    );

    expect(cycles.at(-1)?.year).toBe("2029");
  });

  test("uses a full-length cycle after an overdue snap election estimate", () => {
    // The last cycle took 1.7 years; the estimate after it is long past
    const { cycles } = computeElectionCycles(
      [donation("2023-06-01", 100), donation("2025-01-01", 200)],
      country(["2022-04-03", "2023-12-17"]),
      NOW,
    );

    expect(cycles.map((c) => [c.year, c.isCurrent, c.sum])).toEqual([
      ["2023", false, 100],
      ["2029", true, 200],
    ]);
    expect(summarizeElectionCycles(cycles)?.current?.sum).toBe(200);
  });

  test("returns nothing without a past election", () => {
    expect(
      computeElectionCycles(
        [donation("2021-01-01", 20)],
        country(["2030-01-01"]),
        NOW,
      ).cycles,
    ).toEqual([]);
  });
});

describe("summarizeElectionCycles", () => {
  const { cycles } = computeElectionCycles(
    [
      donation("2016-01-01", 100),
      donation("2020-01-01", 100),
      donation("2021-09-01", 150),
      donation("2023-01-01", 5),
    ],
    country(["2017-09-24", "2021-09-26"]),
    NOW_2024,
  );

  test("finds the latest completed cycle and its final stretch", () => {
    const summary = summarizeElectionCycles(cycles);

    expect(summary?.latest.year).toBe("2021");
    expect(summary && finalStretchSum(summary.latest)).toBe(150);
    expect(summary?.isRecord).toBe(true);
    expect(summary?.current?.sum).toBe(5);
  });

  test("is not a record when an earlier cycle raised more", () => {
    const summary = summarizeElectionCycles(
      computeElectionCycles(
        [donation("2016-01-01", 500), donation("2020-01-01", 100)],
        country(["2017-09-24", "2021-09-26"]),
        NOW,
      ).cycles,
    );

    expect(summary?.isRecord).toBe(false);
  });

  test("needs at least two cycles", () => {
    expect(summarizeElectionCycles(cycles.slice(0, 1))).toBeUndefined();
  });
});

describe("cycleSumAt and finalStretchSum", () => {
  const cycle = {
    election: 0,
    year: "2021",
    isCurrent: false,
    isElectionEstimated: false,
    lengthDays: 1461,
    points: [
      [700, 100],
      [91, 150],
      [90, 200],
      [3, 260],
    ] as [number, number][],
    sum: 260,
  };

  test("reads the cumulative sum at a day before the election", () => {
    expect(cycleSumAt(cycle, 1000)).toBe(0);
    expect(cycleSumAt(cycle, 700)).toBe(100);
    expect(cycleSumAt(cycle, 400)).toBe(100);
    expect(cycleSumAt(cycle, 90)).toBe(200);
    expect(cycleSumAt(cycle, 0)).toBe(260);
  });

  test("counts the final 90 days, day 90 included", () => {
    expect(finalStretchSum(cycle)).toBe(110);
  });
});
