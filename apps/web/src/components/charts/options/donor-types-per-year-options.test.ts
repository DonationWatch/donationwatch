import type { BarSeriesOption } from "echarts";

import { DonorType } from "@donationwatch/core/types/donor";
import { PartyField } from "@donationwatch/core/types/party";
import { describe, expect, it } from "vitest";

import { buildDonorTypesPerYearOption } from "./donor-types-per-year-options";
import {
  PARTY_A,
  PARTY_B,
  TEST_COUNTRY,
  TEST_LOCALE,
  makeTestDonation,
} from "./test-fixtures";

const receiver = PARTY_A[PartyField.Id];
const donation = (
  id: string,
  donorType: DonorType | undefined,
  date: string,
  amount: number,
) => makeTestDonation({ id, receiver, amount, date, donorType });

const build = (donations: ReturnType<typeof donation>[]) =>
  buildDonorTypesPerYearOption({
    donations,
    party: PARTY_A,
    labels: {
      donorType: (type) => `type-${type}`,
      incompleteYear: "year not complete",
      total: (sum) => `Total: ${sum}`,
    },
    currentYear: "2030",
    backgroundColor: "#fff",
    locale: TEST_LOCALE,
    country: TEST_COUNTRY,
    isMobile: false,
  });

describe("buildDonorTypesPerYearOption", () => {
  it("stacks one bar series per donor type, largest type at the bottom", () => {
    const { option, years } = build([
      donation("1", DonorType.Individual, "2021-02-01", 100),
      donation("2", DonorType.TradeUnion, "2021-03-01", 500),
      donation("3", DonorType.TradeUnion, "2022-03-01", 200),
      donation("4", undefined, "2022-05-01", 50),
      // Another party's donation does not count
      makeTestDonation({
        id: "5",
        receiver: PARTY_B[PartyField.Id],
        amount: 9999,
        date: "2022-01-01",
        donorType: DonorType.Company,
      }),
    ]);

    expect(years).toEqual(["2021", "2022"]);
    const series = option.series as BarSeriesOption[];
    expect(
      series.map((s) => ({ name: s.name, stack: s.stack, data: s.data })),
    ).toEqual([
      { name: "type-3", stack: "donorTypes", data: [500, 200] },
      { name: "type-1", stack: "donorTypes", data: [100, null] },
      { name: "type-0", stack: "donorTypes", data: [null, 50] },
    ]);
  });

  it("shows years without donations as empty columns", () => {
    const { option, years } = build([
      donation("1", DonorType.Company, "2019-01-01", 100),
      donation("2", DonorType.Company, "2021", 300),
    ]);

    expect(years).toEqual(["2019", "2020", "2021"]);
    expect((option.series as BarSeriesOption[])[0]?.data).toEqual([
      100,
      null,
      300,
    ]);
  });

  it("gives each donor type its own color, even past the palette wrap", () => {
    // DonorType.Other (0) and DonorType.LimitedLiabilityPartnership (9) share
    // a palette slot
    const { option } = build([
      donation("1", DonorType.Other, "2021-01-01", 100),
      donation("2", DonorType.LimitedLiabilityPartnership, "2021-01-01", 50),
      donation("3", DonorType.Individual, "2021-01-01", 10),
    ]);

    const colors = (option.series as BarSeriesOption[]).map((s) => s.color);
    expect(new Set(colors).size).toBe(3);
  });
});
