import type { TrackedCountry } from "@donationwatch/core/types/country";
import type { CountryConfig } from "@donationwatch/core/types/country-config";
import type {
  DonorInterestAttribution,
  DonorInterestMap,
} from "@donationwatch/core/types/interests";
import type { BigDonor } from "@donationwatch/data/loader/biggest-donors";

import { DonationField } from "@donationwatch/core/types/donation";
import {
  AttributionRole,
  POLICY_INTEREST_TAG_METADATA,
  POLICY_MACRO_DOMAIN_LABELS,
} from "@donationwatch/core/types/interests";
import { COUNTRY_CONFIG } from "@donationwatch/core/utils/country-config";
import { donationYear } from "@donationwatch/core/utils/date";
import { sumBy } from "@donationwatch/core/utils/math";
import fs from "fs";
import path from "path";
import { pathToFileURL } from "url";

import { getLoader } from "../load-data/loaders";
import { getDonations } from "../load-donations";
import { DATA_COUNTRIES_DIR } from "../paths";
import { getCliFlag, promptCountries } from "../utils";

type ReportMode = "all" | "biggest" | "mapped" | "unmapped" | "missing-wiki";

const DATA_DIR = DATA_COUNTRIES_DIR;

const parseArgs = () => {
  const topRaw = getCliFlag("top");
  const top = topRaw ? Math.max(1, Number.parseInt(topRaw, 10)) : undefined;
  const year = getCliFlag(["year", "years"]);
  const quarter = getCliFlag("quarter");
  const modeRaw = (getCliFlag("mode") ?? "all").toLowerCase();
  const mode: ReportMode =
    modeRaw === "biggest" ||
    modeRaw === "mapped" ||
    modeRaw === "unmapped" ||
    modeRaw === "missing-wiki" ||
    modeRaw === "all"
      ? modeRaw
      : "all";

  return { top, mode, year, quarter };
};

const importDataModule = async <T>(filePath: string): Promise<T | null> => {
  if (!fs.existsSync(filePath)) return null;
  const mod = (await import(pathToFileURL(filePath).href)) as { default: T };
  return mod.default;
};

const formatAmount = (amount: number, currency: string): string => {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
};

const formatRole = (role: AttributionRole | number): string => {
  return role === AttributionRole.core || Number(role) === 0
    ? "core"
    : "partial";
};

const formatAttributions = (
  attributions: DonorInterestAttribution[],
  includeDomain = false,
): string => {
  if (!attributions.length) return "UNMAPPED";
  const sorted = [...attributions].sort((a, b) => {
    const aCore =
      a.role === AttributionRole.core || Number(a.role) === 0 ? 0 : 1;
    const bCore =
      b.role === AttributionRole.core || Number(b.role) === 0 ? 0 : 1;
    if (aCore !== bCore) return aCore - bCore;
    return Number(a.tag) - Number(b.tag);
  });

  return sorted
    .map((attr) => {
      const meta = POLICY_INTEREST_TAG_METADATA[attr.tag];
      const role = formatRole(attr.role);
      if (!meta) return `${role}: unknown_tag(${attr.tag})`;
      const domain = POLICY_MACRO_DOMAIN_LABELS[meta.macroDomain];
      return includeDomain
        ? `${role}: ${meta.label} [${domain}]`
        : `${role}: ${meta.label}`;
    })
    .join("; ");
};

const summarizePartyYears = (
  donor: BigDonor,
): { years: string; topParties: string } => {
  const years = Object.keys(donor.partyYearSums).sort();
  const yearRange =
    years.length === 0
      ? "n/a"
      : years.length === 1
        ? years[0]
        : `${years[0]}-${years[years.length - 1]}`;

  const partyTotals = new Map<string, number>();
  for (const yearData of Object.values(donor.partyYearSums)) {
    for (const [partyId, entry] of Object.entries(yearData)) {
      const amount = entry[0] ?? 0;
      partyTotals.set(partyId, (partyTotals.get(partyId) ?? 0) + amount);
    }
  }

  const topParties = [...partyTotals.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([partyId]) => partyId)
    .join(", ");

  return { years: yearRange, topParties: topParties || "n/a" };
};

const parseQuarterFilter = (
  quarter: string,
): { year: string; startMonth: number; endMonth: number; label: string } => {
  const match = quarter.trim().match(/^(\d{4})-?Q([1-4])$/i);
  if (!match) {
    throw new Error(
      `Invalid --quarter "${quarter}". Expected format: YYYY-Q1..Q4 (e.g. 2026-Q3).`,
    );
  }
  const q = Number.parseInt(match[2]!, 10);
  const startMonth = (q - 1) * 3 + 1;
  return {
    year: match[1]!,
    startMonth,
    endMonth: startMonth + 2,
    label: `${match[1]}-Q${q}`,
  };
};

const reportPeriodFromDonations = async (
  country: TrackedCountry,
  options: { top?: number; mode: ReportMode; year?: string; quarter?: string },
) => {
  const cfg = COUNTRY_CONFIG[country];
  const donations = await getDonations(country);
  const donorMeta = (await getLoader(country)).donorMeta;

  const quarterFilter = options.quarter
    ? parseQuarterFilter(options.quarter)
    : null;
  const yearSet = options.year
    ? new Set(
        options.year
          .split(",")
          .map((y) => y.trim())
          .filter(Boolean),
      )
    : null;

  const periodLabel = quarterFilter
    ? quarterFilter.label
    : yearSet
      ? [...yearSet].sort().join(",")
      : "all";

  const byDonor = new Map<
    string,
    { sum: number; count: number; parties: Set<string> }
  >();
  let totalSum = 0;
  let mappedInterestSum = 0;
  let mappedWikiSum = 0;

  for (const d of donations) {
    const date = d[DonationField.Date];
    if (quarterFilter) {
      if (!date.startsWith(`${quarterFilter.year}-`)) continue;
      const month = Number.parseInt(date.slice(5, 7), 10);
      if (month < quarterFilter.startMonth || month > quarterFilter.endMonth) {
        continue;
      }
    } else if (yearSet) {
      if (!yearSet.has(donationYear(d))) continue;
    }

    const donor = d[DonationField.DonorName];
    const amount = d[DonationField.Amount];
    const party = d[DonationField.Receiver];

    totalSum += amount;
    const meta = donorMeta.donors[donor];
    if (meta?.interests?.length) mappedInterestSum += amount;
    if (meta?.wiki) mappedWikiSum += amount;

    const entry = byDonor.get(donor) ?? {
      sum: 0,
      count: 0,
      parties: new Set<string>(),
    };
    entry.sum += amount;
    entry.count++;
    entry.parties.add(party);
    byDonor.set(donor, entry);
  }

  const ranked = [...byDonor.entries()].sort((a, b) => b[1].sum - a[1].sum);
  const limit = options.top ?? 30;
  const filtered = ranked
    .filter(([donor]) => {
      const meta = donorMeta.donors[donor];
      if (options.mode === "unmapped") return !(meta?.interests?.length ?? 0);
      if (options.mode === "mapped") return (meta?.interests?.length ?? 0) > 0;
      if (options.mode === "missing-wiki") return !meta?.wiki;
      return true;
    })
    .slice(0, limit);

  const intPct =
    totalSum > 0 ? ((mappedInterestSum / totalSum) * 100).toFixed(1) : "0.0";
  const wikiPct =
    totalSum > 0 ? ((mappedWikiSum / totalSum) * 100).toFixed(1) : "0.0";

  console.log(
    `# Donor Audit Report: ${cfg.code} (${cfg.id}) — ${periodLabel} [${options.mode}]`,
  );
  console.log("");
  console.log("## Summary");
  console.log(
    `- Period total: ${formatAmount(totalSum, cfg.currency)} across ${byDonor.size} unique donors`,
  );
  console.log(
    `- Interest coverage: ${formatAmount(mappedInterestSum, cfg.currency)} (${intPct}%)`,
  );
  console.log(
    `- Wiki coverage: ${formatAmount(mappedWikiSum, cfg.currency)} (${wikiPct}%)`,
  );
  console.log("");
  console.log(`## Top ${filtered.length} Donors (${options.mode})`);
  console.log(
    "Format: <rank>. <donor> | <sum> | <count> | <wiki> | <parties> | <interests>",
  );
  filtered.forEach(([donor, info], idx) => {
    const meta = donorMeta.donors[donor];
    const wikiLabel = meta?.wiki ? `wiki:${meta.wiki}` : "wiki:MISSING";
    const intLabel = formatAttributions(meta?.interests ?? []);
    console.log(
      `${idx + 1}. ${donor} | ${formatAmount(info.sum, cfg.currency)} | ${info.count} | ${wikiLabel} | ${[...info.parties].slice(0, 4).join(", ")} | ${intLabel}`,
    );
  });
  console.log("");
};

const reportCountry = async (
  country: TrackedCountry,
  options: { top?: number; mode: ReportMode; year?: string; quarter?: string },
) => {
  if (options.year || options.quarter || options.mode === "missing-wiki") {
    await reportPeriodFromDonations(country, options);
    return;
  }

  const countryId = COUNTRY_CONFIG[country].id;
  const countryDir = path.join(DATA_DIR, countryId);
  const interests =
    (await importDataModule<DonorInterestMap>(
      path.join(countryDir, "donor-interests.ts"),
    )) ?? {};
  const biggestDonors =
    (await importDataModule<BigDonor[]>(
      path.join(countryDir, "biggest-donors.ts"),
    )) ?? [];
  const countryConfig = await importDataModule<CountryConfig>(
    path.join(countryDir, "country-config.ts"),
  );

  const currency = countryConfig?.currency ?? "USD";
  const topLimit = options.top ?? biggestDonors.length;
  const topDonors = biggestDonors.slice(0, topLimit);

  const biggestByName = new Map<string, BigDonor>();
  for (const donor of biggestDonors) {
    biggestByName.set(donor.name, donor);
  }

  const mappedTopDonors = topDonors.filter(
    (d) => (interests[d.name]?.length ?? 0) > 0,
  );
  const unmappedTopDonors = topDonors.filter(
    (d) => (interests[d.name]?.length ?? 0) === 0,
  );
  const topTotalSum = sumBy(topDonors, (d) => d.sum);
  const mappedTopSum = sumBy(mappedTopDonors, (d) => d.sum);
  const mappedPct =
    topTotalSum > 0 ? ((mappedTopSum / topTotalSum) * 100).toFixed(1) : "0.0";

  const configuredEntries = Object.entries(interests);

  console.log(`# Donor Interests Audit Report: ${countryId}`);
  console.log("");
  console.log("## Summary");
  console.log(`- Top biggest donors inspected: ${topDonors.length}`);
  console.log(
    `- Mapped in top ${topDonors.length}: ${mappedTopDonors.length}/${topDonors.length} (${formatAmount(mappedTopSum, currency)} / ${formatAmount(topTotalSum, currency)}, ${mappedPct}%)`,
  );
  console.log(
    `- Unmapped in top ${topDonors.length}: ${unmappedTopDonors.length}`,
  );
  console.log(
    `- Total configured donor-interest entities: ${configuredEntries.length}`,
  );
  console.log("");

  if (
    options.mode === "all" ||
    options.mode === "biggest" ||
    options.mode === "unmapped"
  ) {
    const list = options.mode === "unmapped" ? unmappedTopDonors : topDonors;
    const heading =
      options.mode === "unmapped"
        ? `## Unmapped Biggest Donors (${list.length})`
        : `## Biggest Donors (${list.length})`;
    console.log(heading);
    console.log(
      "Format: <rank>. <donor> | <sum> | <years> | <top_parties> | <role: tag [; ...] | UNMAPPED>",
    );
    topDonors.forEach((donor, idx) => {
      const attrs = interests[donor.name] ?? [];
      if (options.mode === "unmapped" && attrs.length > 0) return;
      const { years, topParties } = summarizePartyYears(donor);
      console.log(
        `${idx + 1}. ${donor.name} | ${formatAmount(donor.sum, currency)} | ${years} | ${topParties} | ${formatAttributions(attrs)}`,
      );
    });
    console.log("");
  }

  if (options.mode === "all" || options.mode === "mapped") {
    const sortedConfigured = [...configuredEntries].sort(([a], [b]) => {
      const sumA = biggestByName.get(a)?.sum ?? -1;
      const sumB = biggestByName.get(b)?.sum ?? -1;
      if (sumA !== sumB) return sumB - sumA;
      return a.localeCompare(b);
    });

    console.log(
      `## Configured Donor-Interest Entities (${sortedConfigured.length})`,
    );
    console.log(
      "Format: - <entity> (<sum_if_in_biggest_donors>) -> <role: tag [macro_domain]>",
    );
    for (const [name, attrs] of sortedConfigured) {
      const big = biggestByName.get(name);
      const sumLabel = big
        ? formatAmount(big.sum, currency)
        : "not in biggest-donors";
      console.log(
        `- ${name} (${sumLabel}) -> ${formatAttributions(attrs, true)}`,
      );
    }
    console.log("");
  }
};

const main = async () => {
  const { top, mode, year, quarter } = parseArgs();
  const targets = await promptCountries(
    "What country to report donor interests for?",
  );

  for (const target of targets) {
    const countryDir = path.join(DATA_DIR, COUNTRY_CONFIG[target].id);
    if (!fs.existsSync(countryDir)) {
      console.error(
        `No data directory found for "${target}" at ${countryDir}.`,
      );
      process.exit(1);
    }
    await reportCountry(target, { top, mode, year, quarter });
  }
};

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
