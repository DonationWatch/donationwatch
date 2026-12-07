import type { Donation } from "@donationwatch/core/types/donation";
import type { TagExposureStats } from "@donationwatch/core/types/interests";
import type { Party } from "@donationwatch/core/types/party";

import { TrackedCountry } from "@donationwatch/core/types/country";
import {
  DonationField,
  DonationType,
} from "@donationwatch/core/types/donation";
import { DonorType } from "@donationwatch/core/types/donor";
import { ALL_POLICY_INTEREST_TAGS } from "@donationwatch/core/types/interests";
import { PartyField } from "@donationwatch/core/types/party";
import { COUNTRY_CONFIG } from "@donationwatch/core/utils/country-config";
import { donorIdFor } from "@donationwatch/core/utils/entity-id";
import { getPartiesSync } from "@donationwatch/data/config/parties";
import { getBuild } from "@donationwatch/data/loader/build";
import {
  aggregateDonationInterests,
  aggregateInterestUnion,
  buildDonorInterestLookup,
  getActiveTagStats,
} from "@donationwatch/data/queries/aggregate-interests";

import { UK_DONOR_INTERESTS_BY_NAME } from "../../load-data/uk/donor-interests";

const ukCountryConfig = COUNTRY_CONFIG[TrackedCountry.unitedkingdom];

export const QUARTER_MONTHS: Record<number, string> = {
  1: "January to March",
  2: "April to June",
  3: "July to September",
  4: "October to December",
};

export const QUARTER_MONTHS_SHORT: Record<number, string> = {
  1: "Jan-Mar",
  2: "Apr-Jun",
  3: "Jul-Sep",
  4: "Oct-Dec",
};

export const DONOR_TYPE_LABELS: Partial<Record<DonorType, string>> = {
  [DonorType.Individual]: "Individual",
  [DonorType.Company]: "Company",
  [DonorType.TradeUnion]: "Trade Union",
  [DonorType.UnincorporatedAssociation]: "Unincorporated Association",
  [DonorType.LimitedLiabilityPartnership]: "LLP",
  [DonorType.Trust]: "Trust",
  [DonorType.FriendlySociety]: "Friendly Society",
  [DonorType.BuildingSociety]: "Building Society",
  [DonorType.RegisteredPoliticalParty]: "Political Party",
  [DonorType.PublicFund]: "Public Fund",
  [DonorType.Other]: "Other",
};

export type EntityBucketKey =
  | "individuals"
  | "companies"
  | "tradeUnions"
  | "publicFunds"
  | "other";

export interface QuarterRef {
  year: number;
  quarter: number;
  key: string;
  shortLabel: string;
}

export interface LeaderboardRow {
  partyId: string;
  name: string;
  abbr: string;
  color: string;
  totalSum: number;
  privateSum: number;
  publicSum: number;
  totalCount: number;
  privateCount: number;
  avgPrivateDonation: number;
  prevQuarterTotal: number;
  qoqPct: number | null;
  isOther?: boolean;
  otherPartyCount?: number;
}

export interface TrajectoryPoint {
  key: string;
  shortLabel: string;
  privateSum: number;
}

export interface TrajectorySeries {
  partyId: string;
  name: string;
  abbr: string;
  color: string;
  points: TrajectoryPoint[];
  latestPrivateSum: number;
  prevPrivateSum: number;
  qoqDelta: number;
  qoqPct: number | null;
  cumulative8Q: number;
}

export interface EntityMixBuckets {
  individuals: number;
  companies: number;
  tradeUnions: number;
  publicFunds: number;
  other: number;
}

export interface PartyEntityMixRow {
  partyId: string;
  name: string;
  abbr: string;
  color: string;
  totalSum: number;
  buckets: EntityMixBuckets;
}

export interface TopDonorRow {
  donorId: string;
  donorName: string;
  donorTypeLabel: string;
  amount: number;
  donationCount: number;
  partyId: string;
  partyName: string;
  partyAbbr: string;
  partyColor: string;
  isMultiParty: boolean;
  partiesSummary: string;
  shareOfPartyPrivate: number;
  isFirstTime: boolean;
  lifetimeTotal: number;
}

export interface PartyConcentrationRow {
  partyId: string;
  name: string;
  abbr: string;
  color: string;
  privateSum: number;
  privateCount: number;
  uniqueDonors: number;
  top1DonorName: string;
  top1Amount: number;
  top1Share: number;
  top2To3Amount: number;
  top2To3Share: number;
  restAmount: number;
  restShare: number;
}

export interface UkChartFooterMeta {
  asOfDate: string;
  sourceName: string;
  buildLine: string;
  disclaimerParts: string[];
}

export interface PartyGradientSlice {
  color: string;
  width: number;
}

export interface UkQuarterReport {
  year: number;
  quarter: number;
  quarterKey: string;
  monthsLabel: string;
  monthsShortLabel: string;
  deepLinkPath: string;
  deepLinkUrl: string;
  footerMeta: UkChartFooterMeta;
  gradientColors: PartyGradientSlice[];
  macro: {
    totalSum: number;
    totalCount: number;
    privateSum: number;
    privateCount: number;
    publicSum: number;
    publicCount: number;
    partyCount: number;
    prevQuarter: QuarterRef;
    prevQuarterTotal: number;
    prevQuarterPrivate: number;
    hasPrevQuarter: boolean;
    qoqTotalDelta: number;
    qoqTotalPct: number | null;
    qoqPrivateDelta: number;
    qoqPrivatePct: number | null;
    prevYearQuarter: QuarterRef;
    prevYearTotal: number;
    prevYearPrivate: number;
    hasPrevYearQuarter: boolean;
    yoyTotalDelta: number;
    yoyTotalPct: number | null;
    yoyPrivateDelta: number;
    yoyPrivatePct: number | null;
    historicalPrivateNote: string | null;
  };
  leaderboard: {
    rows: LeaderboardRow[];
    otherRow: LeaderboardRow | null;
    maxTotal: number;
    topTotalParty: LeaderboardRow | null;
    topPrivateParty: LeaderboardRow | null;
    publicFundsChangedTopOrder: boolean;
  };
  trajectory: {
    quarters: QuarterRef[];
    series: TrajectorySeries[];
    maxValue: number;
    biggestQoQGainer: TrajectorySeries | null;
    biggestQoQDecliner: TrajectorySeries | null;
  };
  fundingMix: {
    overallBuckets: EntityMixBuckets;
    overallTotal: number;
    partyRows: PartyEntityMixRow[];
    topDonors: TopDonorRow[];
    top5DonorsSum: number;
    top5ShareOfPrivate: number;
    uniquePrivateDonorCount: number;
  };
  concentrationAndSectors: {
    concentrationRows: PartyConcentrationRow[];
    highestConcentrationParty: PartyConcentrationRow | null;
    sectors: {
      mappedAmount: number;
      mappedShare: number;
      mappedDonorsCount: number;
      topTags: TagExposureStats[];
    };
  };
}

export const UK_SOCIAL_CHART_FILES = {
  leaderboard: "01-party-leaderboard.png",
  trajectory: "02-quarterly-trajectory.png",
  fundingMix: "03-funding-source-mix.png",
  topDonors: "04-top-private-donors.png",
  concentrationAndSectors: "05-concentration-and-sectors.png",
} as const;

export interface SocialPostDraft {
  title: string;
  imageFile: string;
  text: string;
  altText: string;
  xCharCount: number;
}

export interface UkSocialBrief {
  quarter: string;
  months: string;
  deepLink: string;
  macro: {
    totalGBP: number;
    totalCount: number;
    privateGBP: number;
    privateCount: number;
    publicGBP: number;
    qoqTotalPct: number | null;
    yoyTotalPct: number | null;
    historicalPrivateNote: string | null;
  };
  topParties: Array<{
    partyId: string;
    name: string;
    totalGBP: number;
    privateGBP: number;
    publicGBP: number;
    totalCount: number;
    qoqPct: number | null;
  }>;
  topDonors: Array<{
    donorName: string;
    donorUrl: string;
    party: string;
    amountGBP: number;
    donationCount: number;
    shareOfPartyPrivate: number;
    isFirstTime: boolean;
    lifetimeGBP: number;
  }>;
  concentration: Array<{
    party: string;
    top1Donor: string;
    top1AmountGBP: number;
    top1Share: number;
    uniqueDonors: number;
  }>;
  sectors: {
    mappedGBP: number;
    mappedShareOfPrivate: number;
    mappedDonorsCount: number;
    topTags: Array<{
      label: string;
      exposureGBP: number;
      shareOfPrivate: number;
      uniqueDonors: number;
    }>;
  };
}

export const countXChars = (text: string): number => {
  const urlRegex = /https?:\/\/\S+/g;
  let count = text.length;
  for (const match of text.matchAll(urlRegex)) {
    count += 23 - match[0].length;
  }
  return count;
};

export const formatCompactGBP = (val: number): string => {
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
    notation: "compact",
    maximumFractionDigits: Math.abs(val) >= 1_000_000 ? 1 : 0,
  }).format(val);
};

export const formatExactGBP = (val: number): string => {
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
    maximumFractionDigits: 0,
  }).format(val);
};

export const formatSignedDelta = (val: number): string => {
  const formatted = formatCompactGBP(Math.abs(val));
  if (val > 0) return `+${formatted}`;
  if (val < 0) return `-${formatted}`;
  return formatted;
};

export const formatSignedPct = (pct: number): string => {
  const rounded = Math.round(pct);
  if (rounded > 0) return `+${rounded}%`;
  if (rounded < 0) return `-${Math.abs(rounded)}%`;
  return "0%";
};

export const formatCount = (val: number): string => val.toLocaleString("en-GB");

export const getQuarter = (dateStr: string): QuarterRef => {
  const year = parseInt(dateStr.slice(0, 4), 10);
  const month = parseInt(dateStr.slice(5, 7), 10);
  const quarter = Math.ceil(month / 3);
  return {
    year,
    quarter,
    key: `${year}-Q${quarter}`,
    shortLabel: `Q${quarter} ${String(year).slice(-2)}`,
  };
};

export const getQuarterDateRange = (
  year: number,
  quarter: number,
): { startStr: string; endStr: string } => {
  const startMonth = (quarter - 1) * 3 + 1;
  const endMonth = quarter * 3;
  const startStr = `${year}-${String(startMonth).padStart(2, "0")}-01`;
  const lastDay = new Date(year, endMonth, 0).getDate();
  const endStr = `${year}-${String(endMonth).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
  return { startStr, endStr };
};

export const getLastNQuarters = (
  year: number,
  quarter: number,
  count: number,
): QuarterRef[] => {
  const result: QuarterRef[] = [];
  let y = year;
  let q = quarter;
  for (let i = 0; i < count; i++) {
    result.push({
      year: y,
      quarter: q,
      key: `${y}-Q${q}`,
      shortLabel: `Q${q} ${String(y).slice(-2)}`,
    });
    if (q === 1) {
      q = 4;
      y -= 1;
    } else {
      q -= 1;
    }
  }
  return result.toReversed();
};

export const filterDonationsByQuarter = (
  donations: readonly Donation[],
  year: number,
  quarter: number,
): Donation[] => {
  const { startStr, endStr } = getQuarterDateRange(year, quarter);
  return donations.filter(
    (d) => d[DonationField.Date] >= startStr && d[DonationField.Date] <= endStr,
  );
};

export const isPublicFund = (donation: Donation): boolean => {
  return (
    donation[DonationField.DonationType] === DonationType.PublicFunds ||
    donation[DonationField.DonorType] === DonorType.PublicFund
  );
};

export const resolvePartyColor = (partyColor?: string): string => {
  if (partyColor && partyColor.toUpperCase() !== "#FF00FF") {
    return partyColor;
  }
  return "#64748B";
};

const getPartyLookup = (): Map<string, Party> => {
  const map = new Map<string, Party>();
  for (const p of getPartiesSync(TrackedCountry.unitedkingdom)) {
    map.set(p[PartyField.Id], p);
  }
  return map;
};

const resolvePartyMeta = (
  partyMap: Map<string, Party>,
  partyId: string,
): { name: string; abbr: string; color: string } => {
  const party = partyMap.get(partyId);
  const name = party?.[PartyField.Short] || partyId;
  const abbr = party?.[PartyField.Abbr] || name;
  const color = resolvePartyColor(party?.[PartyField.Color]);
  return { name, abbr, color };
};

const classifyEntityBucket = (d: Donation): EntityBucketKey => {
  if (isPublicFund(d)) return "publicFunds";
  const t = d[DonationField.DonorType];
  if (t === DonorType.Individual) return "individuals";
  if (t === DonorType.TradeUnion) return "tradeUnions";
  if (t === DonorType.Company || t === DonorType.LimitedLiabilityPartnership) {
    return "companies";
  }
  return "other";
};

const emptyBuckets = (): EntityMixBuckets => ({
  individuals: 0,
  companies: 0,
  tradeUnions: 0,
  publicFunds: 0,
  other: 0,
});

const computeHistoricalPrivateNote = (
  allDonations: readonly Donation[],
  year: number,
  quarter: number,
  currentPrivateSum: number,
): string | null => {
  if (currentPrivateSum <= 0) return null;

  const quarterPrivateTotals = new Map<
    string,
    { year: number; quarter: number; privateSum: number }
  >();

  for (const d of allDonations) {
    if (isPublicFund(d)) continue;
    const q = getQuarter(d[DonationField.Date]);
    if (q.year > year || (q.year === year && q.quarter >= quarter)) {
      continue;
    }
    const prev = quarterPrivateTotals.get(q.key) ?? {
      year: q.year,
      quarter: q.quarter,
      privateSum: 0,
    };
    prev.privateSum += d[DonationField.Amount];
    quarterPrivateTotals.set(q.key, prev);
  }

  const priorQuarters = Array.from(quarterPrivateTotals.values());
  if (priorQuarters.length < 4) return null;

  // Check all prior quarters chronologically descending
  const sortedPrior = priorQuarters.toSorted(
    (a, b) => b.year - a.year || b.quarter - a.quarter,
  );
  const higherQuarter = sortedPrior.find(
    (q) => q.privateSum >= currentPrivateSum,
  );
  if (!higherQuarter) {
    return "highest quarterly private total in dataset";
  }
  const yearsGap = year - higherQuarter.year;
  if (yearsGap >= 2) {
    return `highest quarterly private total since Q${higherQuarter.quarter} ${higherQuarter.year}`;
  }

  // Fallback: check same quarter in prior years
  const priorSameQuarter = sortedPrior.filter((q) => q.quarter === quarter);
  if (priorSameQuarter.length >= 2) {
    const higherSame = priorSameQuarter.find(
      (q) => q.privateSum >= currentPrivateSum,
    );
    if (!higherSame) {
      return `highest Q${quarter} private total in dataset`;
    }
    if (year - higherSame.year >= 2) {
      return `highest Q${quarter} private total since ${higherSame.year}`;
    }
  }

  return null;
};

export const formatChartDisclaimerLine = (
  footerMeta: UkChartFooterMeta,
  extraNotes: string[] = [],
): string => {
  return [...footerMeta.disclaimerParts, ...extraNotes].join(", ");
};

const buildUkFooterMeta = (
  year: number,
  buildTimestamp?: number,
): UkChartFooterMeta => {
  const ts = buildTimestamp ?? getBuild(TrackedCountry.unitedkingdom).t;
  const asOfDate = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(ts));
  const sourceName = ukCountryConfig.source.name;

  const disclaimerParts: string[] = [
    `over ${formatCompactGBP(ukCountryConfig.minPublicDonationAmount)}`,
  ];

  const req = ukCountryConfig.knownPartyRequirements;
  if (req) {
    if (req.count !== -1 && req.sum === -1) {
      disclaimerParts.push(`only parties ≥ ${req.count} donations`);
    } else if (req.count === -1 && req.sum !== -1) {
      disclaimerParts.push(`only parties ≥ ${formatCompactGBP(req.sum)}`);
    } else if (req.count !== -1 && req.sum !== -1) {
      disclaimerParts.push(
        `only parties ≥ ${req.count} donations or ≥ ${formatCompactGBP(req.sum)}`,
      );
    }
  }

  if (
    ukCountryConfig.preliminaryDataSince &&
    String(year) >= ukCountryConfig.preliminaryDataSince
  ) {
    disclaimerParts.push(
      `preliminary data since ${ukCountryConfig.preliminaryDataSince}`,
    );
  }

  return {
    asOfDate,
    sourceName,
    buildLine: `As of ${asOfDate} · As published by ${sourceName}`,
    disclaimerParts,
  };
};

export const buildUkQuarterReport = (
  allDonations: readonly Donation[],
  year: number,
  quarter: number,
  options?: { buildTimestamp?: number },
): UkQuarterReport => {
  const partyMap = getPartyLookup();
  const { startStr } = getQuarterDateRange(year, quarter);
  const currentDonations = filterDonationsByQuarter(
    allDonations,
    year,
    quarter,
  );
  const privateDonations = currentDonations.filter((d) => !isPublicFund(d));
  const publicDonations = currentDonations.filter((d) => isPublicFund(d));

  const totalSum = currentDonations.reduce(
    (acc, d) => acc + d[DonationField.Amount],
    0,
  );
  const privateSum = privateDonations.reduce(
    (acc, d) => acc + d[DonationField.Amount],
    0,
  );
  const publicSum = publicDonations.reduce(
    (acc, d) => acc + d[DonationField.Amount],
    0,
  );

  const prevQuarterYear = quarter === 1 ? year - 1 : year;
  const prevQuarterNum = quarter === 1 ? 4 : quarter - 1;
  const prevQuarterRef: QuarterRef = {
    year: prevQuarterYear,
    quarter: prevQuarterNum,
    key: `${prevQuarterYear}-Q${prevQuarterNum}`,
    shortLabel: `Q${prevQuarterNum} ${String(prevQuarterYear).slice(-2)}`,
  };
  const prevQuarterDonations = filterDonationsByQuarter(
    allDonations,
    prevQuarterYear,
    prevQuarterNum,
  );
  const prevQuarterTotal = prevQuarterDonations.reduce(
    (acc, d) => acc + d[DonationField.Amount],
    0,
  );
  const prevQuarterPrivate = prevQuarterDonations
    .filter((d) => !isPublicFund(d))
    .reduce((acc, d) => acc + d[DonationField.Amount], 0);

  const prevYearQuarterRef: QuarterRef = {
    year: year - 1,
    quarter,
    key: `${year - 1}-Q${quarter}`,
    shortLabel: `Q${quarter} ${String(year - 1).slice(-2)}`,
  };
  const prevYearDonations = filterDonationsByQuarter(
    allDonations,
    year - 1,
    quarter,
  );
  const prevYearTotal = prevYearDonations.reduce(
    (acc, d) => acc + d[DonationField.Amount],
    0,
  );
  const prevYearPrivate = prevYearDonations
    .filter((d) => !isPublicFund(d))
    .reduce((acc, d) => acc + d[DonationField.Amount], 0);

  const qoqTotalDelta = totalSum - prevQuarterTotal;
  const qoqTotalPct =
    prevQuarterTotal > 0 ? (qoqTotalDelta / prevQuarterTotal) * 100 : null;
  const qoqPrivateDelta = privateSum - prevQuarterPrivate;
  const qoqPrivatePct =
    prevQuarterPrivate > 0
      ? (qoqPrivateDelta / prevQuarterPrivate) * 100
      : null;

  const yoyTotalDelta = totalSum - prevYearTotal;
  const yoyTotalPct =
    prevYearTotal > 0 ? (yoyTotalDelta / prevYearTotal) * 100 : null;
  const yoyPrivateDelta = privateSum - prevYearPrivate;
  const yoyPrivatePct =
    prevYearPrivate > 0 ? (yoyPrivateDelta / prevYearPrivate) * 100 : null;

  // Per-party aggregates for current & previous quarter
  const currByParty = new Map<
    string,
    {
      totalSum: number;
      privateSum: number;
      publicSum: number;
      totalCount: number;
      privateCount: number;
    }
  >();
  for (const d of currentDonations) {
    const pid = d[DonationField.Receiver];
    const entry = currByParty.get(pid) ?? {
      totalSum: 0,
      privateSum: 0,
      publicSum: 0,
      totalCount: 0,
      privateCount: 0,
    };
    const amt = d[DonationField.Amount];
    entry.totalSum += amt;
    entry.totalCount += 1;
    if (isPublicFund(d)) {
      entry.publicSum += amt;
    } else {
      entry.privateSum += amt;
      entry.privateCount += 1;
    }
    currByParty.set(pid, entry);
  }

  const prevByPartyTotal = new Map<string, number>();
  for (const d of prevQuarterDonations) {
    const pid = d[DonationField.Receiver];
    prevByPartyTotal.set(
      pid,
      (prevByPartyTotal.get(pid) ?? 0) + d[DonationField.Amount],
    );
  }

  const allPartyRows: LeaderboardRow[] = Array.from(currByParty.entries())
    .map(([partyId, stats]) => {
      const meta = resolvePartyMeta(partyMap, partyId);
      const prevQuarterPartyTotal = prevByPartyTotal.get(partyId) ?? 0;
      const qoqPct =
        prevQuarterPartyTotal > 0
          ? ((stats.totalSum - prevQuarterPartyTotal) / prevQuarterPartyTotal) *
            100
          : null;
      return {
        partyId,
        name: meta.name,
        abbr: meta.abbr,
        color: meta.color,
        totalSum: stats.totalSum,
        privateSum: stats.privateSum,
        publicSum: stats.publicSum,
        totalCount: stats.totalCount,
        privateCount: stats.privateCount,
        avgPrivateDonation:
          stats.privateCount > 0 ? stats.privateSum / stats.privateCount : 0,
        prevQuarterTotal: prevQuarterPartyTotal,
        qoqPct,
      };
    })
    .toSorted(
      (a, b) =>
        b.totalSum - a.totalSum ||
        b.privateSum - a.privateSum ||
        a.partyId.localeCompare(b.partyId),
    );

  const TOP_PARTIES_COUNT = 6;
  const leaderboardRows = allPartyRows.slice(0, TOP_PARTIES_COUNT);
  const restParties = allPartyRows.slice(TOP_PARTIES_COUNT);
  let otherRow: LeaderboardRow | null = null;
  if (restParties.length > 0) {
    const restPrevTotal = restParties.reduce(
      (acc, r) => acc + r.prevQuarterTotal,
      0,
    );
    const restTotalSum = restParties.reduce((acc, r) => acc + r.totalSum, 0);
    const restPrivateSum = restParties.reduce(
      (acc, r) => acc + r.privateSum,
      0,
    );
    const restPublicSum = restParties.reduce((acc, r) => acc + r.publicSum, 0);
    const restTotalCount = restParties.reduce(
      (acc, r) => acc + r.totalCount,
      0,
    );
    const restPrivateCount = restParties.reduce(
      (acc, r) => acc + r.privateCount,
      0,
    );
    otherRow = {
      partyId: "OTHER",
      name: `Other ${restParties.length} parties`,
      abbr: "Other",
      color: "#64748B",
      totalSum: restTotalSum,
      privateSum: restPrivateSum,
      publicSum: restPublicSum,
      totalCount: restTotalCount,
      privateCount: restPrivateCount,
      avgPrivateDonation:
        restPrivateCount > 0 ? restPrivateSum / restPrivateCount : 0,
      prevQuarterTotal: restPrevTotal,
      qoqPct:
        restPrevTotal > 0
          ? ((restTotalSum - restPrevTotal) / restPrevTotal) * 100
          : null,
      isOther: true,
      otherPartyCount: restParties.length,
    };
  }

  const maxLeaderboardTotal = Math.max(
    ...leaderboardRows.map((r) => r.totalSum),
    otherRow?.totalSum ?? 0,
    1,
  );

  const sortedByPrivate = [...allPartyRows].toSorted(
    (a, b) => b.privateSum - a.privateSum || b.totalSum - a.totalSum,
  );
  const topTotalOrder = allPartyRows.slice(0, 3).map((r) => r.partyId);
  const topPrivateOrder = sortedByPrivate.slice(0, 3).map((r) => r.partyId);
  const publicFundsChangedTopOrder =
    topTotalOrder.length >= 2 &&
    topTotalOrder.some((pid, idx) => topPrivateOrder[idx] !== pid);

  // Card 2: 8-quarter trajectory (private donations)
  const quarters8 = getLastNQuarters(year, quarter, 8);
  const quarter8KeySet = new Set(quarters8.map((q) => q.key));
  const party8QMap = new Map<string, Map<string, number>>();

  for (const d of allDonations) {
    if (isPublicFund(d)) continue;
    const q = getQuarter(d[DonationField.Date]);
    if (!quarter8KeySet.has(q.key)) continue;
    const pid = d[DonationField.Receiver];
    let qMap = party8QMap.get(pid);
    if (!qMap) {
      qMap = new Map<string, number>();
      party8QMap.set(pid, qMap);
    }
    qMap.set(q.key, (qMap.get(q.key) ?? 0) + d[DonationField.Amount]);
  }

  const currentTop4PrivateIds = sortedByPrivate
    .filter((r) => r.privateSum > 0)
    .slice(0, 4)
    .map((r) => r.partyId);

  const cumulative8QList = Array.from(party8QMap.entries())
    .map(([pid, qMap]) => ({
      partyId: pid,
      cumulative: Array.from(qMap.values()).reduce((a, b) => a + b, 0),
    }))
    .toSorted((a, b) => b.cumulative - a.cumulative);

  const cumulativeTop4Ids = cumulative8QList.slice(0, 4).map((x) => x.partyId);

  const candidatePartyIds = Array.from(
    new Set([...currentTop4PrivateIds, ...cumulativeTop4Ids]),
  );

  const trajectorySeries: TrajectorySeries[] = candidatePartyIds
    .map((partyId) => {
      const meta = resolvePartyMeta(partyMap, partyId);
      const qMap = party8QMap.get(partyId) ?? new Map<string, number>();
      const points = quarters8.map((q) => ({
        key: q.key,
        shortLabel: q.shortLabel,
        privateSum: qMap.get(q.key) ?? 0,
      }));
      const latestPrivateSum = points.at(-1)?.privateSum ?? 0;
      const prevPrivateSum = points.at(-2)?.privateSum ?? 0;
      const qoqDelta = latestPrivateSum - prevPrivateSum;
      const qoqPct =
        prevPrivateSum > 0 ? (qoqDelta / prevPrivateSum) * 100 : null;
      const cumulative8Q = points.reduce((acc, p) => acc + p.privateSum, 0);
      return {
        partyId,
        name: meta.name,
        abbr: meta.abbr,
        color: meta.color,
        points,
        latestPrivateSum,
        prevPrivateSum,
        qoqDelta,
        qoqPct,
        cumulative8Q,
      };
    })
    .toSorted(
      (a, b) =>
        b.latestPrivateSum - a.latestPrivateSum ||
        b.cumulative8Q - a.cumulative8Q,
    )
    .slice(0, 5);

  const maxTrajectoryValue = Math.max(
    ...trajectorySeries.flatMap((s) => s.points.map((p) => p.privateSum)),
    1,
  );

  const gainers = trajectorySeries
    .filter((s) => s.qoqDelta > 0)
    .toSorted((a, b) => b.qoqDelta - a.qoqDelta);
  const decliners = trajectorySeries
    .filter((s) => s.qoqDelta < 0)
    .toSorted((a, b) => a.qoqDelta - b.qoqDelta);

  // Card 3: Funding anatomy (entity mix + aggregated top private donors)
  const overallBuckets = emptyBuckets();
  const partyBucketsMap = new Map<string, EntityMixBuckets>();
  for (const d of currentDonations) {
    const bucket = classifyEntityBucket(d);
    const amt = d[DonationField.Amount];
    overallBuckets[bucket] += amt;
    const pid = d[DonationField.Receiver];
    const pb = partyBucketsMap.get(pid) ?? emptyBuckets();
    pb[bucket] += amt;
    partyBucketsMap.set(pid, pb);
  }

  const partyEntityRows: PartyEntityMixRow[] = allPartyRows
    .slice(0, 5)
    .map((r) => ({
      partyId: r.partyId,
      name: r.name,
      abbr: r.abbr,
      color: r.color,
      totalSum: r.totalSum,
      buckets: partyBucketsMap.get(r.partyId) ?? emptyBuckets(),
    }));

  // Donor history across allDonations for first-time & lifetime stats
  const donorHistory = new Map<
    string,
    { hasPrior: boolean; lifetimeTotal: number }
  >();
  for (const d of allDonations) {
    const name = d[DonationField.DonorName];
    const existing = donorHistory.get(name) ?? {
      hasPrior: false,
      lifetimeTotal: 0,
    };
    if (d[DonationField.Date] < startStr) {
      existing.hasPrior = true;
    }
    existing.lifetimeTotal += d[DonationField.Amount];
    donorHistory.set(name, existing);
  }

  const donorAgg = new Map<
    string,
    {
      amount: number;
      count: number;
      donorType: DonorType;
      byParty: Map<string, number>;
    }
  >();

  for (const d of privateDonations) {
    const name = d[DonationField.DonorName];
    const amt = d[DonationField.Amount];
    const pid = d[DonationField.Receiver];
    const existing = donorAgg.get(name) ?? {
      amount: 0,
      count: 0,
      donorType: d[DonationField.DonorType] ?? DonorType.Other,
      byParty: new Map<string, number>(),
    };
    existing.amount += amt;
    existing.count += 1;
    existing.byParty.set(pid, (existing.byParty.get(pid) ?? 0) + amt);
    donorAgg.set(name, existing);
  }

  const topDonors: TopDonorRow[] = Array.from(donorAgg.entries())
    .toSorted(([, a], [, b]) => b.amount - a.amount)
    .slice(0, 5)
    .map(([donorName, info]) => {
      const sortedPartiesForDonor = Array.from(info.byParty.entries()).toSorted(
        ([, a], [, b]) => b - a,
      );
      const [primaryPartyId, primaryPartyDonorAmt] =
        sortedPartiesForDonor[0] ?? ["UNKNOWN", 0];
      const primaryMeta = resolvePartyMeta(partyMap, primaryPartyId);
      const partyPrivateSum = currByParty.get(primaryPartyId)?.privateSum ?? 0;
      const isMultiParty = sortedPartiesForDonor.length > 1;
      const partiesSummary = sortedPartiesForDonor
        .map(([pid]) => resolvePartyMeta(partyMap, pid).abbr)
        .join(", ");
      const hist = donorHistory.get(donorName);
      return {
        donorId: donorIdFor(ukCountryConfig, donorName),
        donorName,
        donorTypeLabel: DONOR_TYPE_LABELS[info.donorType] ?? "Other",
        amount: info.amount,
        donationCount: info.count,
        partyId: primaryPartyId,
        partyName: primaryMeta.name,
        partyAbbr: primaryMeta.abbr,
        partyColor: primaryMeta.color,
        isMultiParty,
        partiesSummary,
        shareOfPartyPrivate:
          partyPrivateSum > 0 ? primaryPartyDonorAmt / partyPrivateSum : 0,
        isFirstTime: !(hist?.hasPrior ?? false),
        lifetimeTotal: hist?.lifetimeTotal ?? info.amount,
      };
    });

  const top5DonorsSum = topDonors.reduce((acc, d) => acc + d.amount, 0);
  const top5ShareOfPrivate = privateSum > 0 ? top5DonorsSum / privateSum : 0;

  // Card 4: Single-donor concentration + policy sectors
  const top5PrivateParties = sortedByPrivate
    .filter((r) => r.privateSum > 0)
    .slice(0, 5);

  const concentrationRows: PartyConcentrationRow[] = top5PrivateParties.map(
    (partyRow) => {
      const partyPrivateDonations = privateDonations.filter(
        (d) => d[DonationField.Receiver] === partyRow.partyId,
      );
      const byDonor = new Map<string, number>();
      for (const d of partyPrivateDonations) {
        const dn = d[DonationField.DonorName];
        byDonor.set(dn, (byDonor.get(dn) ?? 0) + d[DonationField.Amount]);
      }
      const sortedDonors = Array.from(byDonor.entries()).toSorted(
        ([, a], [, b]) => b - a,
      );
      const [top1DonorName, top1Amount] = sortedDonors[0] ?? ["N/A", 0];
      const top2To3Amount = sortedDonors
        .slice(1, 3)
        .reduce((acc, [, amt]) => acc + amt, 0);
      const restAmount = Math.max(
        0,
        partyRow.privateSum - top1Amount - top2To3Amount,
      );
      return {
        partyId: partyRow.partyId,
        name: partyRow.name,
        abbr: partyRow.abbr,
        color: partyRow.color,
        privateSum: partyRow.privateSum,
        privateCount: partyRow.privateCount,
        uniqueDonors: sortedDonors.length,
        top1DonorName,
        top1Amount,
        top1Share:
          partyRow.privateSum > 0 ? top1Amount / partyRow.privateSum : 0,
        top2To3Amount,
        top2To3Share:
          partyRow.privateSum > 0 ? top2To3Amount / partyRow.privateSum : 0,
        restAmount,
        restShare:
          partyRow.privateSum > 0 ? restAmount / partyRow.privateSum : 0,
      };
    },
  );

  const majorConcentrationCandidates = concentrationRows.filter(
    (c) => c.privateSum >= 500_000,
  );
  const concentrationPool =
    majorConcentrationCandidates.length > 0
      ? majorConcentrationCandidates
      : concentrationRows;
  const highestConcentrationParty =
    [...concentrationPool].toSorted((a, b) => b.top1Share - a.top1Share)[0] ??
    null;

  const interestLookup = buildDonorInterestLookup(
    ukCountryConfig,
    UK_DONOR_INTERESTS_BY_NAME,
  );
  const interestAgg = aggregateDonationInterests(
    privateDonations,
    interestLookup,
  );
  const interestUnion = aggregateInterestUnion(
    ALL_POLICY_INTEREST_TAGS,
    privateDonations,
    interestLookup,
    privateSum,
  );
  const topTags = getActiveTagStats(interestAgg.tagStats, "exposure").slice(
    0,
    6,
  );

  const deepLinkPath = `donation.watch/en/unitedkingdom/${year}`;
  const footerMeta = buildUkFooterMeta(year, options?.buildTimestamp);

  const gradientColors: PartyGradientSlice[] = [];
  if (totalSum > 0 && allPartyRows.length > 0) {
    let otherWidth = 0;
    for (const row of allPartyRows) {
      const pct = (row.totalSum / totalSum) * 100;
      if (pct >= 1) {
        gradientColors.push({ color: row.color, width: pct });
      } else {
        otherWidth += pct;
      }
    }
    if (otherWidth > 0) {
      gradientColors.push({ color: "#94A3B8", width: otherWidth });
    }
  } else {
    gradientColors.push({ color: "#4338CA", width: 100 });
  }

  return {
    year,
    quarter,
    quarterKey: `${year}-Q${quarter}`,
    monthsLabel: QUARTER_MONTHS[quarter] ?? "",
    monthsShortLabel: QUARTER_MONTHS_SHORT[quarter] ?? "",
    deepLinkPath,
    deepLinkUrl: `https://${deepLinkPath}`,
    footerMeta,
    gradientColors,
    macro: {
      totalSum,
      totalCount: currentDonations.length,
      privateSum,
      privateCount: privateDonations.length,
      publicSum,
      publicCount: publicDonations.length,
      partyCount: currByParty.size,
      prevQuarter: prevQuarterRef,
      prevQuarterTotal,
      prevQuarterPrivate,
      hasPrevQuarter: prevQuarterDonations.length > 0,
      qoqTotalDelta,
      qoqTotalPct,
      qoqPrivateDelta,
      qoqPrivatePct,
      prevYearQuarter: prevYearQuarterRef,
      prevYearTotal,
      prevYearPrivate,
      hasPrevYearQuarter: prevYearDonations.length > 0,
      yoyTotalDelta,
      yoyTotalPct,
      yoyPrivateDelta,
      yoyPrivatePct,
      historicalPrivateNote: computeHistoricalPrivateNote(
        allDonations,
        year,
        quarter,
        privateSum,
      ),
    },
    leaderboard: {
      rows: leaderboardRows,
      otherRow,
      maxTotal: maxLeaderboardTotal,
      topTotalParty: allPartyRows[0] ?? null,
      topPrivateParty: sortedByPrivate[0] ?? null,
      publicFundsChangedTopOrder,
    },
    trajectory: {
      quarters: quarters8,
      series: trajectorySeries,
      maxValue: maxTrajectoryValue,
      biggestQoQGainer: gainers[0] ?? null,
      biggestQoQDecliner: decliners[0] ?? null,
    },
    fundingMix: {
      overallBuckets,
      overallTotal: totalSum,
      partyRows: partyEntityRows,
      topDonors,
      top5DonorsSum,
      top5ShareOfPrivate,
      uniquePrivateDonorCount: donorAgg.size,
    },
    concentrationAndSectors: {
      concentrationRows,
      highestConcentrationParty,
      sectors: {
        mappedAmount: interestUnion.totalExposureAmount,
        mappedShare: interestUnion.shareOfTotalPartyDonations,
        mappedDonorsCount: interestUnion.matchedDonorsCount,
        topTags,
      },
    },
  };
};

export const truncateText = (text: string, maxLen: number): string => {
  if (text.length <= maxLen) return text;
  if (maxLen <= 3) return text.slice(0, Math.max(0, maxLen));
  return `${text.slice(0, maxLen - 3).trimEnd()}...`;
};

const pickFirstWithinXLimit = (candidates: string[]): string => {
  for (const candidate of candidates) {
    if (countXChars(candidate) <= 280) {
      return candidate;
    }
  }
  const shortest = candidates.at(-1) ?? "";
  const excess = countXChars(shortest) - 280;
  if (excess <= 0) return shortest;
  return truncateText(shortest, Math.max(20, shortest.length - excess));
};

export const buildEditorialThread = (
  report: UkQuarterReport,
): { posts: SocialPostDraft[]; brief: UkSocialBrief } => {
  const {
    year,
    quarter,
    monthsLabel,
    monthsShortLabel,
    macro,
    leaderboard,
    trajectory,
  } = report;
  const topPrivate = leaderboard.topPrivateParty;
  const privateLeaders = [...leaderboard.rows]
    .filter((r) => r.privateSum > 0)
    .toSorted((a, b) => b.privateSum - a.privateSum)
    .slice(0, 3);

  // Post 1: Lead + Party Leaderboard (compact GBP, <= 280 X chars)
  const qoqFragment =
    macro.hasPrevQuarter && macro.qoqTotalPct !== null
      ? `${formatSignedPct(macro.qoqTotalPct)} vs Q${macro.prevQuarter.quarter}`
      : null;
  const yoyFragment =
    macro.hasPrevYearQuarter && macro.yoyTotalPct !== null
      ? `${formatSignedPct(macro.yoyTotalPct)} YoY`
      : null;
  const deltaParts = [qoqFragment, yoyFragment].filter(Boolean).join(", ");
  const deltaSuffix = deltaParts ? `: ${deltaParts}` : "";

  const leadLine = `UK parties reported ${formatCompactGBP(macro.totalSum)} across ${formatCount(macro.totalCount)} donations in Q${quarter} ${year} (${monthsShortLabel})${deltaSuffix}.`;

  const formatRunnerUps = (count: number) =>
    privateLeaders
      .slice(1, 1 + count)
      .map(
        (p) => `${truncateText(p.abbr, 16)} ${formatCompactGBP(p.privateSum)}`,
      );

  const makeLeaderLine = (leaderName: string, runnerUpCount: number) => {
    if (!topPrivate) return "";
    const runnerUps = formatRunnerUps(runnerUpCount);
    const ahead =
      runnerUps.length > 0 ? `, ahead of ${runnerUps.join(" and ")}` : "";
    return `${leaderName} led private gifts (${formatCompactGBP(topPrivate.privateSum)})${ahead}.`;
  };

  const publicClause =
    macro.publicSum > 0
      ? ` Public funds added ${formatCompactGBP(macro.publicSum)}.`
      : "";

  const formatPost1 = (
    bodyLine: string,
    includePublic: boolean,
    includeTag: boolean,
  ) =>
    [
      leadLine,
      "",
      `${bodyLine}${includePublic ? publicClause : ""}`.trim(),
      "",
      `${report.deepLinkUrl}${includeTag ? " #UKPolitics" : ""}`,
    ]
      .filter((line, idx, arr) => !(line === "" && arr[idx - 1] === ""))
      .join("\n");

  const fullLeaderName = topPrivate ? truncateText(topPrivate.name, 26) : "";
  const shortLeaderName = topPrivate ? truncateText(topPrivate.abbr, 18) : "";

  const post1Text = pickFirstWithinXLimit([
    formatPost1(makeLeaderLine(fullLeaderName, 2), true, true),
    formatPost1(makeLeaderLine(shortLeaderName, 2), true, false),
    formatPost1(makeLeaderLine(shortLeaderName, 1), true, false),
    formatPost1(makeLeaderLine(shortLeaderName, 0), false, false),
    `UK parties reported ${formatCompactGBP(macro.totalSum)} across ${formatCount(macro.totalCount)} donations in Q${quarter} ${year}.\n\n${report.deepLinkUrl}`,
  ]);

  const alt1 = `Horizontal stacked bar chart of UK political party donations in Q${quarter} ${year} (${monthsLabel}). Total accepted: ${formatCompactGBP(macro.totalSum)} (${formatCompactGBP(macro.privateSum)} private, ${formatCompactGBP(macro.publicSum)} public funds) across ${macro.partyCount} parties. Top parties: ${leaderboard.rows
    .slice(0, 4)
    .map(
      (r) =>
        `${r.name} ${formatCompactGBP(r.totalSum)} (${formatCompactGBP(r.privateSum)} private)`,
    )
    .join("; ")}. Source: UK Electoral Commission via ${report.deepLinkPath}.`;

  // Post 2: 8-Quarter Trajectory (compact GBP, <= 280 X chars)
  const gainer = trajectory.biggestQoQGainer;
  const decliner = trajectory.biggestQoQDecliner;
  const moverParts: string[] = [];
  if (gainer) {
    moverParts.push(
      `${gainer.abbr} rose ${formatSignedDelta(gainer.qoqDelta)}${gainer.qoqPct !== null ? ` (${formatSignedPct(gainer.qoqPct)})` : ""}`,
    );
  }
  if (decliner) {
    moverParts.push(
      `${decliner.abbr} fell ${formatCompactGBP(Math.abs(decliner.qoqDelta))}${decliner.qoqPct !== null ? ` (${formatSignedPct(decliner.qoqPct)})` : ""}`,
    );
  }
  const yoyPrivatePart =
    macro.hasPrevYearQuarter && macro.yoyPrivatePct !== null
      ? `, ${formatSignedPct(macro.yoyPrivatePct)} YoY`
      : "";
  const histNoteSentence = macro.historicalPrivateNote
    ? `${macro.historicalPrivateNote.charAt(0).toUpperCase()}${macro.historicalPrivateNote.slice(1)}.`
    : "";

  const post2Base = [
    `8-quarter private trend into Q${quarter} ${year}: ${formatCompactGBP(macro.privateSum)} total${yoyPrivatePart}.`,
    "",
    moverParts.length > 0 ? `${moverParts.join("; ")}.` : "",
  ]
    .filter((line, idx, arr) => !(line === "" && arr[idx - 1] === ""))
    .join("\n")
    .trim();

  const post2WithMilestone = histNoteSentence
    ? `${post2Base}\n${histNoteSentence}`
    : post2Base;
  const post2Text =
    countXChars(post2WithMilestone) <= 280 ? post2WithMilestone : post2Base;

  const alt2 = `Multi-line chart tracking private quarterly donations to the top ${trajectory.series.length} UK parties over 8 quarters from ${trajectory.quarters[0]?.shortLabel} to ${trajectory.quarters.at(-1)?.shortLabel}. In Q${quarter} ${year}: ${trajectory.series.map((s) => `${s.abbr} ${formatCompactGBP(s.latestPrivateSum)}`).join(", ")}. Source: UK Electoral Commission via ${report.deepLinkPath}.`;

  // Post 3: Funding Source Mix (compact GBP, <= 280 X chars)
  const b = report.fundingMix.overallBuckets;
  const totalForPct = Math.max(report.fundingMix.overallTotal, 1);
  const pct = (v: number) => Math.round((v / totalForPct) * 100);

  const post3Lead = `Q${quarter} ${year} funding mix (${formatCompactGBP(report.fundingMix.overallTotal)} total): Individuals ${pct(b.individuals)}% (${formatCompactGBP(b.individuals)}), public funds ${pct(b.publicFunds)}%, companies ${pct(b.companies)}%, unions ${pct(b.tradeUnions)}%.`;

  const formatPartyMixHighlight = (row: PartyEntityMixRow): string => {
    const rt = Math.max(row.totalSum, 1);
    const indP = Math.round((row.buckets.individuals / rt) * 100);
    const pubP = Math.round((row.buckets.publicFunds / rt) * 100);
    const unionP = Math.round((row.buckets.tradeUnions / rt) * 100);
    const compP = Math.round((row.buckets.companies / rt) * 100);
    const secondary =
      unionP >= 10
        ? ` (+${unionP}% unions)`
        : pubP >= 15
          ? ` (+${pubP}% public)`
          : compP >= 15
            ? ` (+${compP}% companies)`
            : "";
    return `${truncateText(row.abbr, 12)} ${indP}% individuals${secondary}`;
  };

  const mixParties = report.fundingMix.partyRows.slice(0, 3);
  const post3Text = pickFirstWithinXLimit([
    mixParties.length > 0
      ? `${post3Lead}\n\nBy party: ${mixParties.map(formatPartyMixHighlight).join(", ")}.`
      : post3Lead,
    mixParties.length > 1
      ? `${post3Lead}\n\nBy party: ${mixParties.slice(0, 2).map(formatPartyMixHighlight).join(", ")}.`
      : post3Lead,
    post3Lead,
  ]);

  const alt3 = `100% stacked bar chart breaking down UK party funding by donor entity type in Q${quarter} ${year} (${formatCompactGBP(report.fundingMix.overallTotal)} total): Individuals ${pct(b.individuals)}%, Public Funds ${pct(b.publicFunds)}%, Companies ${pct(b.companies)}%, Trade Unions ${pct(b.tradeUnions)}%, Other ${pct(b.other)}%, shown overall and across the top 5 recipient parties.`;

  // Post 4: Top Private Donors (compact GBP, <= 280 X chars)
  const topDonorsList = report.fundingMix.topDonors;
  const top5SharePct = Math.round(report.fundingMix.top5ShareOfPrivate * 100);

  const post4Header = `Top 5 private donors gave ${formatCompactGBP(report.fundingMix.top5DonorsSum)} in Q${quarter} ${year} (${top5SharePct}% of private money across ${formatCount(report.fundingMix.uniquePrivateDonorCount)} donors):`;

  const buildDonorLine = (d: TopDonorRow, nameLimit: number): string => {
    const giftSuffix = d.donationCount > 1 ? ` (${d.donationCount})` : "";
    const partyLabel = truncateText(
      d.isMultiParty ? d.partiesSummary : d.partyAbbr,
      18,
    );
    return `- ${truncateText(d.donorName, nameLimit)}: ${formatCompactGBP(d.amount)} to ${partyLabel}${giftSuffix}`;
  };

  const post4Text = pickFirstWithinXLimit([
    [
      post4Header,
      ...topDonorsList.slice(0, 4).map((d) => buildDonorLine(d, 26)),
    ].join("\n"),
    [
      post4Header,
      ...topDonorsList.slice(0, 3).map((d) => buildDonorLine(d, 26)),
    ].join("\n"),
    [
      post4Header,
      ...topDonorsList.slice(0, 3).map((d) => buildDonorLine(d, 18)),
    ].join("\n"),
    [
      post4Header,
      ...topDonorsList.slice(0, 2).map((d) => buildDonorLine(d, 20)),
    ].join("\n"),
    [
      post4Header,
      ...topDonorsList.slice(0, 1).map((d) => buildDonorLine(d, 20)),
    ].join("\n"),
    post4Header,
  ]);

  const alt4 = `Horizontal bar chart ranking the top 5 aggregated private donors to UK political parties in Q${quarter} ${year} (${formatCompactGBP(report.fundingMix.top5DonorsSum)}, ${top5SharePct}% of private money): ${topDonorsList.map((d, idx) => `#${idx + 1} ${d.donorName} (${formatExactGBP(d.amount)} to ${d.partyName})`).join(", ")}. Excludes public funds.`;

  // Post 5: Concentration & Policy Sectors (compact GBP, <= 280 X chars)
  const highestConc = report.concentrationAndSectors.highestConcentrationParty;
  const sectors = report.concentrationAndSectors.sectors;
  const mappedPct = Math.round(sectors.mappedShare * 100);
  const top2Tags = sectors.topTags.slice(0, 2);

  const buildConcSentence = (partyLen: number, donorLen: number) =>
    highestConc
      ? `Single-donor reliance peaked at ${truncateText(highestConc.abbr, partyLen)}: ${truncateText(highestConc.top1DonorName, donorLen)} gave ${Math.round(highestConc.top1Share * 100)}% of private funds (${formatCompactGBP(highestConc.top1Amount)}).`
      : "";

  const formatSectorList = (tags: TagExposureStats[], labelLen?: number) =>
    tags
      .map(
        (t) =>
          `${labelLen ? truncateText(t.label, labelLen) : t.label} (${formatCompactGBP(t.totalExposureAmount)})`,
      )
      .join(", ");

  const buildSectorSentence = (tags: TagExposureStats[], labelLen?: number) =>
    tags.length > 0
      ? `Mapped sectors (${mappedPct}% of private): ${formatSectorList(tags, labelLen)}.`
      : `${mappedPct}% of Q${quarter} private funding matched curated sectors.`;

  const sourceLine = `${ukCountryConfig.source.name} (over ${formatCompactGBP(ukCountryConfig.minPublicDonationAmount)}): ${report.deepLinkUrl}`;

  const assemblePost5 = (conc: string, sec: string) =>
    [conc, "", sec, "", sourceLine]
      .filter((line, idx, arr) => !(line === "" && arr[idx - 1] === ""))
      .join("\n")
      .trim();

  const post5Text = pickFirstWithinXLimit([
    assemblePost5(buildConcSentence(18, 24), buildSectorSentence(top2Tags)),
    assemblePost5(
      buildConcSentence(18, 24),
      buildSectorSentence(top2Tags.slice(0, 1)),
    ),
    assemblePost5(
      buildConcSentence(14, 16),
      buildSectorSentence(top2Tags.slice(0, 1), 22),
    ),
    assemblePost5(buildConcSentence(14, 16), ""),
    `${mappedPct}% of Q${quarter} private funding matched mapped sectors.\n\n${sourceLine}`,
  ]);

  const alt5 = `Two-panel chart for Q${quarter} ${year}. Left: private donor concentration across the top 5 parties${highestConc ? `, with ${highestConc.name} at ${Math.round(highestConc.top1Share * 100)}% from ${highestConc.top1DonorName}` : ""}. Right: top mapped policy interest sectors covering ${mappedPct}% of private funding (${formatCompactGBP(sectors.mappedAmount)}), led by ${sectors.topTags
    .slice(0, 3)
    .map((t) => `${t.label} ${formatCompactGBP(t.totalExposureAmount)}`)
    .join(", ")}.`;

  const posts: SocialPostDraft[] = [
    {
      title: "1. Lead & Party Leaderboard",
      imageFile: UK_SOCIAL_CHART_FILES.leaderboard,
      text: post1Text,
      altText: alt1,
      xCharCount: countXChars(post1Text),
    },
    {
      title: "2. 8-Quarter Private Trajectory",
      imageFile: UK_SOCIAL_CHART_FILES.trajectory,
      text: post2Text,
      altText: alt2,
      xCharCount: countXChars(post2Text),
    },
    {
      title: "3. Funding Source Mix",
      imageFile: UK_SOCIAL_CHART_FILES.fundingMix,
      text: post3Text,
      altText: alt3,
      xCharCount: countXChars(post3Text),
    },
    {
      title: "4. Top Private Donors",
      imageFile: UK_SOCIAL_CHART_FILES.topDonors,
      text: post4Text,
      altText: alt4,
      xCharCount: countXChars(post4Text),
    },
    {
      title: "5. Concentration & Policy Sectors",
      imageFile: UK_SOCIAL_CHART_FILES.concentrationAndSectors,
      text: post5Text,
      altText: alt5,
      xCharCount: countXChars(post5Text),
    },
  ];

  const brief: UkSocialBrief = {
    quarter: report.quarterKey,
    months: report.monthsLabel,
    deepLink: report.deepLinkUrl,
    macro: {
      totalGBP: macro.totalSum,
      totalCount: macro.totalCount,
      privateGBP: macro.privateSum,
      privateCount: macro.privateCount,
      publicGBP: macro.publicSum,
      qoqTotalPct: macro.qoqTotalPct,
      yoyTotalPct: macro.yoyTotalPct,
      historicalPrivateNote: macro.historicalPrivateNote,
    },
    topParties: leaderboard.rows.map((r) => ({
      partyId: r.partyId,
      name: r.name,
      totalGBP: r.totalSum,
      privateGBP: r.privateSum,
      publicGBP: r.publicSum,
      totalCount: r.totalCount,
      qoqPct: r.qoqPct,
    })),
    topDonors: report.fundingMix.topDonors.map((d) => ({
      donorName: d.donorName,
      donorUrl: `${report.deepLinkUrl.replace(`/${year}`, "")}/donor/${d.donorId}`,
      party: d.partyName,
      amountGBP: d.amount,
      donationCount: d.donationCount,
      shareOfPartyPrivate: d.shareOfPartyPrivate,
      isFirstTime: d.isFirstTime,
      lifetimeGBP: d.lifetimeTotal,
    })),
    concentration: report.concentrationAndSectors.concentrationRows.map(
      (c) => ({
        party: c.name,
        top1Donor: c.top1DonorName,
        top1AmountGBP: c.top1Amount,
        top1Share: c.top1Share,
        uniqueDonors: c.uniqueDonors,
      }),
    ),
    sectors: {
      mappedGBP: sectors.mappedAmount,
      mappedShareOfPrivate: sectors.mappedShare,
      mappedDonorsCount: sectors.mappedDonorsCount,
      topTags: sectors.topTags.map((t) => ({
        label: t.label,
        exposureGBP: t.totalExposureAmount,
        shareOfPrivate: t.shareOfTotalPartyDonations,
        uniqueDonors: t.uniqueDonorsCount,
      })),
    },
  };

  return { posts, brief };
};
