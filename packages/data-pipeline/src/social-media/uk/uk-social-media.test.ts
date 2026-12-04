import type { Donation, ReceiverId } from "@donationwatch/core/types/donation";

import { TrackedCountry } from "@donationwatch/core/types/country";
import {
  AddressField,
  DonationField,
  DonationType,
} from "@donationwatch/core/types/donation";
import { DonorType } from "@donationwatch/core/types/donor";
import { PartyField } from "@donationwatch/core/types/party";
import { getPartiesSync } from "@donationwatch/data/config/parties";
import { describe, expect, it } from "vitest";

import { buildPreviewHtml } from "./uk-preview-html";
import {
  UK_SOCIAL_CHART_FILES,
  buildEditorialThread,
  buildUkQuarterReport,
  formatChartDisclaimerLine,
} from "./uk-quarter-stats";

const makeDonation = (
  id: string,
  date: string,
  receiver: string,
  donorName: string,
  amount: number,
  options?: {
    donorType?: DonorType;
    donationType?: DonationType;
  },
): Donation => ({
  [DonationField.Id]: id,
  [DonationField.Date]: date,
  [DonationField.Receiver]: receiver as ReceiverId,
  [DonationField.DonorName]: donorName,
  [DonationField.Amount]: amount,
  [DonationField.Address]: { [AddressField.Country]: "UK" },
  [DonationField.DonorType]: options?.donorType ?? DonorType.Individual,
  [DonationField.DonationType]: options?.donationType ?? DonationType.Money,
});

describe("UK quarterly social media analytics & thread", () => {
  const sampleDonations: Donation[] = [
    // Prior year Q2 2025
    makeDonation("y1", "2025-05-10", "LABOUR", "Lord David Sainsbury", 400_000),
    makeDonation(
      "y2",
      "2025-06-01",
      "TORIES",
      "Lord Michael S Farmer",
      300_000,
    ),

    // Prior quarter Q1 2026
    makeDonation("q1a", "2026-01-15", "LABOUR", "Unite the Union", 1_000_000, {
      donorType: DonorType.TradeUnion,
    }),
    makeDonation("q1b", "2026-02-20", "TORIES", "Ecotricity Ltd", 500_000, {
      donorType: DonorType.Company,
    }),

    // Current quarter Q2 2026
    // REFORM: £4.0M private across 2 gifts from Ben Peter Delo (first time) + £500k other = £4.5M
    makeDonation("c1", "2026-04-10", "REFORM", "Ben Peter Delo", 3_000_000),
    makeDonation("c2", "2026-05-12", "REFORM", "Ben Peter Delo", 1_000_000),
    makeDonation("c3", "2026-06-01", "REFORM", "New Small Donor", 500_000),

    // TORIES: £2.0M private + £3.0M public funds = £5.0M total (beats REFORM on total, behind on private)
    makeDonation(
      "c4",
      "2026-04-15",
      "TORIES",
      "Lord Michael S Farmer",
      1_500_000,
    ),
    makeDonation(
      "c5",
      "2026-05-18",
      "TORIES",
      "Corporate Backer Ltd",
      500_000,
      {
        donorType: DonorType.Company,
      },
    ),
    makeDonation("c6", "2026-06-10", "TORIES", "House of Commons", 3_000_000, {
      donorType: DonorType.PublicFund,
      donationType: DonationType.PublicFunds,
    }),

    // LABOUR: £2.5M private (ahead of TORIES private)
    makeDonation(
      "c7",
      "2026-04-20",
      "LABOUR",
      "Lord David Sainsbury",
      1_500_000,
    ),
    makeDonation("c8", "2026-05-25", "LABOUR", "Unite the Union", 1_000_000, {
      donorType: DonorType.TradeUnion,
    }),
  ];

  it("separates private vs public funds, aggregates donors, and detects first-time donors", () => {
    const report = buildUkQuarterReport(sampleDonations, 2026, 2);

    expect(report.macro.totalSum).toBe(12_000_000);
    expect(report.macro.privateSum).toBe(9_000_000);
    expect(report.macro.publicSum).toBe(3_000_000);
    expect(report.macro.partyCount).toBe(3);

    // Total ranking puts TORIES #1 (£5M) ahead of REFORM (#2, £4.5M),
    // while private ranking puts REFORM #1 (£4.5M) ahead of LABOUR (#2, £2.5M) and TORIES (#3, £2M).
    expect(report.leaderboard.topTotalParty?.partyId).toBe("TORIES");
    expect(report.leaderboard.topPrivateParty?.partyId).toBe("REFORM");
    expect(report.leaderboard.publicFundsChangedTopOrder).toBe(true);

    // Party colors match the canonical UK parties config verbatim
    const configuredColors = new Map<string, string>(
      getPartiesSync(TrackedCountry.unitedkingdom).map((p) => [
        p[PartyField.Id],
        p[PartyField.Color],
      ]),
    );
    for (const partyId of ["TORIES", "REFORM", "LABOUR"] as const) {
      const row = report.leaderboard.rows.find((r) => r.partyId === partyId);
      expect(row?.color).toBe(configuredColors.get(partyId));
    }

    expect(report.fundingMix.uniquePrivateDonorCount).toBe(6);

    // Top donors aggregated across multiple gifts
    const topDonor = report.fundingMix.topDonors[0]!;
    expect(topDonor.donorName).toBe("Ben Peter Delo");
    expect(topDonor.amount).toBe(4_000_000);
    expect(topDonor.donationCount).toBe(2);
    expect(topDonor.isFirstTime).toBe(true);
    expect(topDonor.lifetimeTotal).toBe(4_000_000);
    expect(topDonor.shareOfPartyPrivate).toBeCloseTo(4_000_000 / 4_500_000, 5);

    // Returning donors should not be marked first-time and should sum lifetime total
    const sainsbury = report.fundingMix.topDonors.find(
      (d) => d.donorName === "Lord David Sainsbury",
    );
    expect(sainsbury?.isFirstTime).toBe(false);
    expect(sainsbury?.lifetimeTotal).toBe(1_900_000);

    // Concentration shares sum to ~1 per party
    for (const row of report.concentrationAndSectors.concentrationRows) {
      expect(row.top1Share + row.top2To3Share + row.restShare).toBeCloseTo(
        1,
        5,
      );
    }

    // Mapped policy sectors include Ben Peter Delo, Lord Michael S Farmer, Lord David Sainsbury, Unite the Union
    // = 4M + 1.5M + 1.5M + 1M = 8M out of 9M private
    expect(report.concentrationAndSectors.sectors.mappedAmount).toBe(8_000_000);
    expect(report.concentrationAndSectors.sectors.mappedShare).toBeCloseTo(
      8 / 9,
      5,
    );
    expect(
      report.concentrationAndSectors.sectors.topTags.length,
    ).toBeGreaterThan(0);
  });

  it("produces 5 editorial posts with deep links and no em-dashes", () => {
    const report = buildUkQuarterReport(sampleDonations, 2026, 2);
    const { posts, brief } = buildEditorialThread(report);

    expect(posts).toHaveLength(5);
    expect(brief.quarter).toBe("2026-Q2");
    expect(posts.map((p) => p.imageFile)).toEqual([
      UK_SOCIAL_CHART_FILES.leaderboard,
      UK_SOCIAL_CHART_FILES.trajectory,
      UK_SOCIAL_CHART_FILES.fundingMix,
      UK_SOCIAL_CHART_FILES.topDonors,
      UK_SOCIAL_CHART_FILES.concentrationAndSectors,
    ]);

    for (const post of posts) {
      expect(post.text).not.toContain("—");
      expect(post.altText).not.toContain("—");
      expect(post.text.length).toBeGreaterThan(40);
      expect(post.xCharCount).toBeLessThanOrEqual(280);
      expect(post.text).not.toMatch(/£\d{1,3},\d{3}/);
      expect(post.altText.length).toBeGreaterThan(40);
    }

    expect(posts[0]!.text).toContain(
      "https://donation.watch/en/unitedkingdom/2026",
    );
    expect(posts[4]!.text).toContain(
      "https://donation.watch/en/unitedkingdom/2026",
    );
    expect(posts[4]!.text).toContain("over £1k");
  });

  it("caps all 5 posts at 280 X chars even with long donor, party, and multi-party names", () => {
    const longNameDonations: Donation[] = [
      makeDonation("p1", "2026-01-10", "LABOUR", "Prior Donor", 1_000_000),
      makeDonation(
        "y1",
        "2025-05-10",
        "TOWERHAMLETSFIRST",
        "Long Multi Party Institutional Backer International Holdings Ltd",
        500_000,
        { donorType: DonorType.Company },
      ),
      makeDonation(
        "l1",
        "2026-04-12",
        "TOWERHAMLETSFIRST",
        "Extraordinarily Long Institutional Political Donor Syndicate Name Plc",
        5_000_000,
        { donorType: DonorType.Company },
      ),
      makeDonation(
        "l2",
        "2026-05-01",
        "CHRISTIANPARTY",
        "Extraordinarily Long Institutional Political Donor Syndicate Name Plc",
        2_000_000,
        { donorType: DonorType.Company },
      ),
      makeDonation(
        "l3",
        "2026-05-05",
        "BUCKINGHAMSHIRE",
        "Second Very Long Individual Philanthropist Foundation Name",
        3_000_000,
      ),
      makeDonation(
        "l4",
        "2026-05-15",
        "ALLIANCEPARTYNI",
        "Third Extremely Verbose Trade Union Organization Federation",
        2_500_000,
        { donorType: DonorType.TradeUnion },
      ),
      makeDonation("l5", "2026-06-01", "LABOUR", "Unite the Union", 1_800_000, {
        donorType: DonorType.TradeUnion,
      }),
    ];

    const report = buildUkQuarterReport(longNameDonations, 2026, 2);
    const { posts } = buildEditorialThread(report);

    expect(posts).toHaveLength(5);
    for (const post of posts) {
      expect(post.xCharCount).toBeLessThanOrEqual(280);
      expect(post.text).not.toContain("—");
    }
  });

  it("generates an escaped preview.html containing all posts and image references", () => {
    const report = buildUkQuarterReport(sampleDonations, 2026, 2);
    const { posts, brief } = buildEditorialThread(report);
    const html = buildPreviewHtml(report, posts, brief, true);

    expect(html).toContain("<!doctype html>");
    expect(html).not.toContain("—");
    expect(html.toLowerCase()).not.toContain("text-transform: uppercase");
    expect(html.toLowerCase()).not.toContain("font-weight: 700");
    for (const post of posts) {
      expect(html).toContain(`./${post.imageFile}`);
    }
    expect(html).toContain("over £1k");
    expect(html).toContain("Crypto &amp; Fintech");
    expect(html).toContain("Ben Peter Delo");
  });

  it("builds canonical DonationWatch chart footer disclaimers", () => {
    const report = buildUkQuarterReport(sampleDonations, 2026, 2);

    expect(report.footerMeta.buildLine).toContain(
      "As published by Electoral Commission",
    );
    const disclaimer = formatChartDisclaimerLine(report.footerMeta, [
      "AI-assisted categorization",
    ]);
    expect(disclaimer).toContain("over £1k");
    expect(disclaimer).toContain("only parties ≥ £10k");
    expect(disclaimer).toContain("preliminary data since 2026");
    expect(disclaimer).toContain("AI-assisted categorization");
  });
});
