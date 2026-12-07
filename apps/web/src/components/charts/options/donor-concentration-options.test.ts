import type { BarSeriesOption, LineSeriesOption } from "echarts";

import { DonationType } from "@donationwatch/core/types/donation";
import { PartyField } from "@donationwatch/core/types/party";
import { ANONYMIZED_DONOR_KEYWORD } from "@donationwatch/core/utils/config";
import { describe, expect, it } from "vitest";

import {
  PARETO_TOP_DONORS,
  buildDonorParetoOption,
  computeDonorConcentration,
  donorsForHalf,
  summarizeDonorConcentration,
  topDonorShare,
} from "./donor-concentration-options";
import {
  PARTY_A,
  TEST_COUNTRY,
  TEST_LOCALE,
  makeTestDonation,
} from "./test-fixtures";

const receiver = PARTY_A[PartyField.Id];
const donation = (id: string, donor: string, amount: number) =>
  makeTestDonation({ id, donor, receiver, amount, date: "2024-01-01" });

describe("computeDonorConcentration", () => {
  it("sums per donor, sorts biggest first, excludes state funding and counts anonymized donations as unnamed", () => {
    const c = computeDonorConcentration([
      donation("1", "A", 100),
      donation("2", "B", 600),
      donation("3", "A", 200),
      donation("4", ANONYMIZED_DONOR_KEYWORD, 100),
      makeTestDonation({
        id: "5",
        donor: "House of Commons",
        receiver,
        amount: 10_000,
        date: "2024-01-01",
        donationType: DonationType.PublicFunds,
      }),
    ]);

    expect(c.total).toBe(1000);
    expect(c.unnamedSum).toBe(100);
    expect(c.donors).toEqual([
      { name: "B", sum: 600 },
      { name: "A", sum: 300 },
    ]);
    expect(topDonorShare(c, 1)).toBeCloseTo(600 / 1000);
    expect(donorsForHalf(c)).toBe(1);

    const summary = summarizeDonorConcentration(c);
    expect(summary).toEqual({
      total: 1000,
      namedDonorCount: 2,
      topDonor: { name: "B", sum: 600 },
      top1Share: 0.6,
      donorsForHalf: 1,
    });
  });

  it("includes top5Share and top10Share only when enough named donors exist", () => {
    const donations = Array.from({ length: 12 }, (_, i) =>
      donation(String(i), `Donor ${i}`, 100),
    );
    const summary = summarizeDonorConcentration(
      computeDonorConcentration(donations),
    );

    expect(summary?.top5Share).toBeCloseTo(5 / 12);
    expect(summary?.top10Share).toBeCloseTo(10 / 12);
    expect(summary?.donorsForHalf).toBe(6);
  });
});

describe("buildDonorParetoOption", () => {
  it("shows the top donors, one bar for all others, a cumulative line to 100%, and escapes tooltip HTML", () => {
    const donations = [
      donation("xss", "Acme <script>alert(1)</script> & Co", 2000),
      ...Array.from({ length: PARETO_TOP_DONORS + 4 }, (_, i) =>
        donation(String(i), `Donor ${i}`, 1000 - i),
      ),
    ];
    const option = buildDonorParetoOption({
      concentration: computeDonorConcentration(donations),
      colors: {
        donor: "#f00",
        unnamed: "#999",
        share: "#333",
        half: "#aaa",
      },
      labels: {
        amount: "Amount",
        share: "Share",
        donorRank: "Rank",
        otherDonors: (n) => `${n} others`,
        unnamed: "Anonymous",
        shareUpToHere: (s) => s,
      },
      backgroundColor: "#fff",
      locale: TEST_LOCALE,
      country: TEST_COUNTRY,
      isMobile: false,
    });
    const [bars, line] = option.series as [BarSeriesOption, LineSeriesOption];

    expect(bars.data).toHaveLength(PARETO_TOP_DONORS + 1);
    expect((line.data as number[]).at(-1)).toBeCloseTo(100);

    const formatter = (
      option.tooltip as { formatter: (params: { dataIndex: number }) => string }
    ).formatter;
    const html = formatter({ dataIndex: 0 });
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("&amp; Co");
  });
});
