import type {
  Currency,
  TrackedCountry,
} from "@donationwatch/core/types/country";
import type { CountryConfig } from "@donationwatch/core/types/country-config";
import type { Donation, ReceiverId } from "@donationwatch/core/types/donation";
import type {
  DonorMeta,
  DonorMetaSource,
  DonorMetaRelation,
} from "@donationwatch/core/types/donor";
import type {
  DonorInterestAttribution,
  DonorInterestMap,
} from "@donationwatch/core/types/interests";
import type { Party } from "@donationwatch/core/types/party";
import type { PartyYearStats } from "@donationwatch/core/types/party-stats";
import type { TransparencyData } from "@donationwatch/core/types/transparency";
import type {
  GlobalBiggestDonation,
  GlobalBiggestDonor,
} from "@donationwatch/data/loader/global-biggest-donations";
import type { CountryPartyDonorStats } from "@donationwatch/data/loader/party-donor-stats";
import type { PartyYearStatsByYear } from "@donationwatch/data/loader/party-year-stats";

import {
  DonationField,
  DonationType,
} from "@donationwatch/core/types/donation";
import { DonorType } from "@donationwatch/core/types/donor";
import { PartyField } from "@donationwatch/core/types/party";
import { PartyStatField } from "@donationwatch/core/types/party-stats";
import { firstItem, lastItem } from "@donationwatch/core/utils/array";
import {
  ANONYMIZED_DONOR_KEYWORD,
  BIGGEST_DONATIONS_COUNT,
  DONOR_TO_PARTY_BY_YEAR,
  GLOBAL_BIGGEST_DONATIONS_COUNT,
  GLOBAL_BIGGEST_DONORS_COUNT,
  MOST_RECENT_HISTORY_SIZE,
  REDACTED_DONOR_KEYWORD,
} from "@donationwatch/core/utils/config";
import { COUNTRIES } from "@donationwatch/core/utils/countries";
import { convertToEur } from "@donationwatch/core/utils/currency";
import { donationYear, isYearOnlyDate } from "@donationwatch/core/utils/date";
import { donorIdFor, donorShard } from "@donationwatch/core/utils/entity-id";
import { Features, hasFeature } from "@donationwatch/core/utils/features";
import { sumPartySums } from "@donationwatch/core/utils/math";
import { getLongName } from "@donationwatch/core/utils/party";
import { donationDateSorter } from "@donationwatch/core/utils/sort";
import { getWikiArticles } from "@donationwatch/data/loader/wiki";
import { getCountryConfig } from "@donationwatch/data/queries/get-country-config";
import { getHistory } from "@donationwatch/data/queries/get-history";
import { computePartyDonorStats } from "@donationwatch/data/queries/get-party-donor-stats";
import { computePeriodDonorStats } from "@donationwatch/data/queries/get-period-donor-stats";
import { computeYearDonationStats } from "@donationwatch/data/queries/get-year-donation-stats";
import assert from "assert";
import fs from "fs/promises";
import { isMainThread } from "node:worker_threads";
import path from "path";

import { loadDonations } from "../load-donations";
import {
  DATA_COUNTRIES_DIR,
  WEB_PUBLIC_DATA_DIR,
  WEB_PUBLIC_DIR,
  taskDataFile,
} from "../paths";
import {
  getCliCountries,
  jsonAsTsModuleWithType,
  parseJsonTsModule,
} from "../utils";
import { runCountryWorkers, serveCountryWorker } from "./country-workers";
import { buildLegacyDonorIdTable } from "./entity-ids";
import {
  donationsToDonationsDocumentWithDonorIds,
  donationsToDonationsDocumentWithoutDonorIds,
} from "./util";

const FILE_WRITE_CONCURRENCY = 32;

const forEachConcurrent = async <T>(
  items: readonly T[],
  concurrency: number,
  fn: (item: T) => Promise<void>,
): Promise<void> => {
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(concurrency, items.length) }, async () => {
      while (next < items.length) {
        await fn(items[next++]!);
      }
    }),
  );
};

const insertTopN = <T>(
  top: T[],
  item: T,
  limit: number,
  isBetter: (candidate: T, existing: T) => boolean,
): void => {
  let insertAt = top.length;
  while (insertAt > 0 && isBetter(item, top[insertAt - 1]!)) {
    insertAt--;
  }
  if (insertAt < limit) {
    top.splice(insertAt, 0, item);
    if (top.length > limit) top.pop();
  }
};

const compareDonationDate = (a: Donation, b: Donation): number =>
  donationDateSorter(
    {
      [DonationField.Date]: a[DonationField.Date],
      [DonationField.Id]: a[DonationField.Id],
      idx: a[DonationField.Id],
    },
    {
      [DonationField.Date]: b[DonationField.Date],
      [DonationField.Id]: b[DonationField.Id],
      idx: b[DonationField.Id],
    },
  );

const buildMostRecentDonations = (
  country: CountryConfig,
  donations: Donation[],
) => {
  const yearsSet = new Set(country.years);
  const top: Donation[] = [];

  for (const donation of donations) {
    const date = donation[DonationField.Date];
    if (!date || !yearsSet.has(donationYear(donation))) continue;

    // Fast-path reject: newest donations are kept in `top` (descending).
    if (
      top.length === MOST_RECENT_HISTORY_SIZE &&
      date < top[top.length - 1]![DonationField.Date]
    ) {
      continue;
    }

    insertTopN(
      top,
      donation,
      MOST_RECENT_HISTORY_SIZE,
      (candidate, existing) => compareDonationDate(candidate, existing) > 0,
    );
  }

  return getHistory(country, top.toReversed());
};

const getPartiesForCountry = async (
  country: TrackedCountry,
): Promise<Party[]> => {
  const partiesModule = await import(
    path.join(DATA_COUNTRIES_DIR, country, "parties.ts")
  );
  return partiesModule.default;
};

const buildPartySums = (
  country: CountryConfig,
  parties: Party[],
  donations: Donation[],
) => {
  const result: PartyYearStatsByYear = {};

  const rawSums: Record<
    string,
    Record<
      string,
      {
        sum: number;
        count: number;
        lastDonation: string;
        hasYearOnlyDonations?: boolean;
      }
    >
  > = {};

  const yearsSet = new Set(country.years);
  const partiesSet = new Set(parties.map((p) => p[PartyField.Id]));

  donations.forEach((donation) => {
    const year = donationYear(donation);
    if (!yearsSet.has(year)) return;
    const receiver = donation[DonationField.Receiver];
    if (!partiesSet.has(receiver)) return;

    rawSums[year] ??= {};
    rawSums[year][receiver] ??= {
      sum: 0,
      count: 0,
      lastDonation: donation[DonationField.Date],
    };

    if (isYearOnlyDate(donation[DonationField.Date])) {
      rawSums[year][receiver].hasYearOnlyDonations = true;
    }

    rawSums[year][receiver].sum += donation[DonationField.Amount];
    rawSums[year][receiver].count++;
    if (rawSums[year][receiver].lastDonation < donation[DonationField.Date]) {
      rawSums[year][receiver].lastDonation = donation[DonationField.Date];
    }
  });

  country.years.forEach((year) => {
    const partyStatsForYear: Record<string, PartyYearStats> = {};
    const activeParties = parties.filter(
      (party: Party) =>
        firstItem(party[PartyField.Years]) <= year &&
        year <= lastItem(party[PartyField.Years]),
    );

    activeParties.forEach((party) => {
      const stats = rawSums[year]?.[party[PartyField.Id]];
      if (stats) {
        partyStatsForYear[party[PartyField.Id]] = {
          [PartyStatField.Sum]: stats.sum,
          [PartyStatField.Count]: stats.count,
          [PartyStatField.LastDonation]: stats.lastDonation,
          ...(stats.hasYearOnlyDonations
            ? { [PartyStatField.HasYearOnlyDonations]: true }
            : {}),
        };
      }
    });
    result[year] = partyStatsForYear;
  });

  return result;
};

const buildPartyDonorStats = (
  country: CountryConfig,
  parties: Party[],
  donations: Donation[],
  donorInterests: DonorInterestMap,
): CountryPartyDonorStats => {
  const perParty: Record<string, Donation[]> = {};
  for (const party of parties) {
    perParty[party[PartyField.Id]] = [];
  }
  for (const donation of donations) {
    const receiver = donation[DonationField.Receiver];
    if (perParty[receiver]) {
      perParty[receiver].push(donation);
    }
  }

  // One clock for all parties; the client recomputes with it (`computedAt`)
  const now = Date.now();
  const result: CountryPartyDonorStats = {};
  for (const party of parties) {
    const partyId = party[PartyField.Id];
    const stats = computePartyDonorStats(partyId, perParty[partyId] ?? [], {
      now,
      country,
      donorInterests,
    });
    if (stats) {
      result[partyId] = stats;
    }
  }

  return result;
};

const buildBiggestDonors = (country: CountryConfig, donations: Donation[]) => {
  const amount = 30;

  // First find the biggest donors, then build the per-party/year breakdown
  // only for those instead of for every donor.
  const donorSums = new Map<string, number>();
  for (const donation of donations) {
    const donorName = donation[DonationField.DonorName];
    donorSums.set(
      donorName,
      (donorSums.get(donorName) ?? 0) + donation[DonationField.Amount],
    );
  }
  const biggest = new Map(
    [...donorSums]
      .toSorted(([, a], [, b]) => b - a)
      .slice(0, amount)
      .map(([name, sum]) => [
        name,
        { sum, partyYearSums: {} as PartyYearStatsByYear },
      ]),
  );

  for (const donation of donations) {
    const donor = biggest.get(donation[DonationField.DonorName]);
    if (!donor) continue;
    const year = donationYear(donation);
    const receiver = donation[DonationField.Receiver];

    donor.partyYearSums[year] ??= {};
    donor.partyYearSums[year][receiver] ??= {
      [PartyStatField.Sum]: 0,
      [PartyStatField.Count]: 0,
      [PartyStatField.LastDonation]: donation[DonationField.Date],
    };
    donor.partyYearSums[year][receiver][PartyStatField.Sum] +=
      donation[DonationField.Amount];
    donor.partyYearSums[year][receiver][PartyStatField.Count]++;
  }

  return [...biggest].map(([name, { sum, partyYearSums }]) => ({
    id: donorIdFor(country, name),
    name,
    sum,
    partyYearSums,
  }));
};

const buildWikiDonors = (
  country: CountryConfig,
  donations: Donation[],
  donorMeta?: DonorMetaSource,
) => {
  if (!donorMeta?.donors) return [];

  const result: Record<
    string,
    { name: string; sum: number; partyYearSums: PartyYearStatsByYear }
  > = {};

  const wikiDonorNames = new Set(
    Object.entries(donorMeta.donors)
      .filter(([, meta]) => meta.wiki)
      .map(([name]) => name),
  );

  donations.forEach((donation) => {
    const donorName = donation[DonationField.DonorName];
    if (!wikiDonorNames.has(donorName)) return;

    const year = donationYear(donation);
    const donorId = donorIdFor(country, donorName);
    result[donorId] ??= {
      sum: 0,
      name: donorName,
      partyYearSums: {},
    };
    result[donorId].sum += donation[DonationField.Amount];

    result[donorId].partyYearSums ??= {};
    result[donorId].partyYearSums[year] ??= {};
    result[donorId].partyYearSums[year][donation[DonationField.Receiver]] ??= {
      [PartyStatField.Sum]: 0,
      [PartyStatField.Count]: 0,
      [PartyStatField.LastDonation]: donation[DonationField.Date],
    };

    result[donorId].partyYearSums[year][donation[DonationField.Receiver]][
      PartyStatField.Sum
    ] += donation[DonationField.Amount];
    result[donorId].partyYearSums[year][donation[DonationField.Receiver]][
      PartyStatField.Count
    ]++;
  });

  return Object.entries(result).map(([id, { name, sum, partyYearSums }]) => ({
    id,
    name,
    sum,
    partyYearSums,
  }));
};

const buildBiggestDonations = (
  country: CountryConfig,
  donations: Donation[],
) => {
  const top: Donation[] = [];
  for (const donation of donations) {
    const amount = donation[DonationField.Amount];
    if (
      top.length === BIGGEST_DONATIONS_COUNT &&
      amount <= top[top.length - 1]![DonationField.Amount]
    ) {
      continue;
    }

    insertTopN(
      top,
      donation,
      BIGGEST_DONATIONS_COUNT,
      (candidate, existing) =>
        candidate[DonationField.Amount] > existing[DonationField.Amount],
    );
  }
  return top;
};

/** A country's candidates for the global "biggest" lists. */
interface GlobalBiggestCandidates {
  donations: GlobalBiggestDonation[];
  donors: GlobalBiggestDonor[];
}

/**
 * The country's biggest donation per donor and biggest donors, limited to as
 * many as the global lists hold, since no more than that can make it into them.
 */
const buildGlobalBiggestCandidates = (
  countryConfig: CountryConfig,
  donations: Donation[],
): GlobalBiggestCandidates => {
  const donorSums = new Map<
    string,
    { sum: number; donationCount: number; partySums: Map<ReceiverId, number> }
  >();
  const donorMaxDonations = new Map<string, Donation>();

  for (const donation of donations) {
    const donorName = donation[DonationField.DonorName];
    if (
      !donorName ||
      donorName.startsWith(DONOR_TO_PARTY_BY_YEAR) ||
      donorName.startsWith(REDACTED_DONOR_KEYWORD) ||
      donorName.startsWith(ANONYMIZED_DONOR_KEYWORD)
    ) {
      continue;
    }
    if (
      donation[DonationField.DonationType] === DonationType.PublicFunds ||
      donation[DonationField.DonorType] === DonorType.PublicFund
    ) {
      continue;
    }

    const amount = donation[DonationField.Amount];
    const currentMax = donorMaxDonations.get(donorName);
    if (!currentMax || amount > currentMax[DonationField.Amount]) {
      donorMaxDonations.set(donorName, donation);
    }

    const party = donation[DonationField.Receiver];
    const existing = donorSums.get(donorName);
    if (existing) {
      existing.sum += amount;
      existing.donationCount += 1;
      existing.partySums.set(
        party,
        (existing.partySums.get(party) ?? 0) + amount,
      );
    } else {
      donorSums.set(donorName, {
        sum: amount,
        donationCount: 1,
        partySums: new Map([[party, amount]]),
      });
    }
  }

  return {
    donations: [...donorMaxDonations.values()]
      .toSorted((a, b) => b[DonationField.Amount] - a[DonationField.Amount])
      .slice(0, GLOBAL_BIGGEST_DONATIONS_COUNT)
      .map((donation): GlobalBiggestDonation => {
        const donorName = donation[DonationField.DonorName];
        const amount = donation[DonationField.Amount];
        return {
          id: donation[DonationField.Id],
          donor: donorName,
          donorId: donorIdFor(countryConfig, donorName),
          country: countryConfig.id,
          party: donation[DonationField.Receiver],
          amount,
          currency: countryConfig.currency,
          amountInEur: convertToEur(amount, countryConfig.currency),
          date: donation[DonationField.Date],
          ...(donation[DonationField.DonorType] !== undefined
            ? { donorType: donation[DonationField.DonorType] }
            : {}),
          ...(donation[DonationField.DuplicateIndex] !== undefined
            ? { duplicateIndex: donation[DonationField.DuplicateIndex] }
            : {}),
        };
      }),
    donors: [...donorSums]
      .toSorted(([, a], [, b]) => b.sum - a.sum)
      .slice(0, GLOBAL_BIGGEST_DONORS_COUNT)
      .map(
        ([donor, { sum, donationCount, partySums }]): GlobalBiggestDonor => ({
          donor,
          donorId: donorIdFor(countryConfig, donor),
          country: countryConfig.id,
          currency: countryConfig.currency,
          sum,
          sumInEur: convertToEur(sum, countryConfig.currency),
          donationCount,
          parties: [...partySums]
            .toSorted(([, a], [, b]) => b - a)
            .map(([party, partySum]) => ({ party, sum: partySum })),
        }),
      ),
  };
};

/**
 * Merges the per-country candidates (given in a fixed country order, so ties
 * always resolve the same way) into the global lists and writes them.
 */
const writeGlobalBiggestFiles = async (
  candidates: GlobalBiggestCandidates[],
) => {
  const topDonations = candidates
    .flatMap((c) => c.donations)
    .toSorted((a, b) => b.amountInEur - a.amountInEur)
    .slice(0, GLOBAL_BIGGEST_DONATIONS_COUNT);

  const topDonors = candidates
    .flatMap((c) => c.donors)
    .toSorted((a, b) => b.sumInEur - a.sumInEur)
    .slice(0, GLOBAL_BIGGEST_DONORS_COUNT);

  const globalDataDir = path.join(DATA_COUNTRIES_DIR, "global");
  await fs.mkdir(globalDataDir, { recursive: true });

  await Promise.all([
    fs.writeFile(
      path.join(globalDataDir, "biggest-donations.ts"),
      jsonAsTsModuleWithType(JSON.stringify(topDonations), {
        name: "GlobalBiggestDonation[]",
        import:
          "import type {GlobalBiggestDonation} from '../../loader/global-biggest-donations';",
      }),
    ),
    fs.writeFile(
      path.join(globalDataDir, "biggest-donors.ts"),
      jsonAsTsModuleWithType(JSON.stringify(topDonors), {
        name: "GlobalBiggestDonor[]",
        import:
          "import type {GlobalBiggestDonor} from '../../loader/global-biggest-donations';",
      }),
    ),
  ]);
};

const prebuildWikipediaJsons = async (country: CountryConfig) => {
  const publicDataDir = path.join(WEB_PUBLIC_DATA_DIR, country.id);
  const byPageId = path.join(publicDataDir, "wikipedia/by-pageId");

  await fs.mkdir(byPageId, { recursive: true });

  const { articles } = await getWikiArticles(country.id);

  await forEachConcurrent(
    Object.entries(articles),
    FILE_WRITE_CONCURRENCY,
    async ([pageId, article]) => {
      await fs.writeFile(
        path.join(byPageId, `${pageId}.json`),
        JSON.stringify({ extract: article }),
      );
    },
  );
};

const buildDataIndex = async (countries: TrackedCountry[]) => {
  const dataDir = WEB_PUBLIC_DATA_DIR;

  // load all country configs
  const configs: {
    id: TrackedCountry;
    currency: Currency;
    years: string[];
    parties: { id: string; name: string }[];
  }[] = [];

  for (const country of countries) {
    const config = await getCountryConfig(country);
    const parties = await getPartiesForCountry(country);
    configs.push({
      id: country,
      currency: config.currency,
      years: config.years,
      parties: parties.map((p) => ({
        id: p[PartyField.Id],
        name: getLongName(p),
      })),
    });
  }

  await fs.writeFile(
    path.join(dataDir, `index.json`),
    JSON.stringify({
      last_updated: new Date().toISOString(),
      configs,
    }),
  );
};

const postprocessGeojson = async () => {
  const publicDataDir = path.join(WEB_PUBLIC_DIR, "geojson");

  await fs.mkdir(publicDataDir, { recursive: true });

  for (const name of [
    "europe",
    "austria",
    "germany",
    "canada",
    "unitedstates",
  ]) {
    const content = await import(`./geojson/${name}.ts`).then(
      (module) => module.default,
    );
    await fs.writeFile(
      path.join(publicDataDir, `${name}.json`),
      JSON.stringify(content),
    );
  }
};

const prebuildStaticNormalizationJsons = async (country: CountryConfig) => {
  const dataDir = path.join(WEB_PUBLIC_DATA_DIR, country.id);
  const transparencyPath = taskDataFile(country.code, "transparency.ts");
  const normalized = parseJsonTsModule<TransparencyData>(
    await fs.readFile(transparencyPath, "utf8"),
  );

  await fs.writeFile(
    path.join(dataDir, "normalized.json"),
    JSON.stringify(normalized),
  );
};

const prebuiltDonorIds = async (
  country: CountryConfig,
  donations: Donation[],
) => {
  const publicDataDir = path.join(WEB_PUBLIC_DATA_DIR, country.id);
  const fileName = path.join(publicDataDir, "donor-ids.json");
  const donorSums: Record<string, number> = {};

  donations.forEach((donation) => {
    donorSums[donation[DonationField.DonorName]] ??= 0;
    donorSums[donation[DonationField.DonorName]] +=
      donation[DonationField.Amount];
  });

  await fs.writeFile(
    fileName,
    JSON.stringify({
      donors: Object.entries(donorSums)
        .toSorted(([, a], [, b]) => b - a)
        .map(([id]) => id),
    }),
  );
};

const prebuildDonorMeta = async (
  country: CountryConfig,
  donations: Donation[],
  donorMeta: DonorMetaSource,
) => {
  const donorMetaDir = path.join(WEB_PUBLIC_DATA_DIR, country.id, "donor-meta");

  await fs.mkdir(donorMetaDir, { recursive: true });

  const processedMeta: Record<string, DonorMeta> = {};

  const relationDonors = new Set<string>();

  donorMeta.relations?.forEach((relations) => {
    relations.forEach((rel) => relationDonors.add(rel[0]));
  });

  // [donor, sums]
  const donorPartySums: Record<string, PartyYearStatsByYear> = {};

  donations.forEach((donation) => {
    const receiver = donation[DonationField.Receiver];
    const donor = donation[DonationField.DonorName];

    if (!relationDonors.has(donor)) {
      return;
    }

    const year = donationYear(donation);
    donorPartySums[donor] ??= {};
    donorPartySums[donor][year] ??= {};
    donorPartySums[donor][year][receiver] ??= {
      [PartyStatField.Sum]: 0,
      [PartyStatField.Count]: 0,
      [PartyStatField.LastDonation]: donation[DonationField.Date],
    };

    donorPartySums[donor][year][donation[DonationField.Receiver]][
      PartyStatField.Sum
    ] += donation[DonationField.Amount];
    donorPartySums[donor][year][donation[DonationField.Receiver]][
      PartyStatField.Count
    ]++;
    if (
      donorPartySums[donor][year][donation[DonationField.Receiver]][
        PartyStatField.LastDonation
      ] < donation[DonationField.Date]
    ) {
      donorPartySums[donor][year][donation[DonationField.Receiver]][
        PartyStatField.LastDonation
      ] = donation[DonationField.Date];
    }
  });

  // populate relations
  donorMeta.relations?.forEach((entries) => {
    entries.forEach(([donor]) => {
      assert(
        donorPartySums[donor],
        `Relation uses donor that has no sums: ${donor}`,
      );

      processedMeta[donor] ??= {};
      processedMeta[donor].relations ??= [];

      // add all other donors in the relation for that donor
      processedMeta[donor].relations.push(
        ...entries
          .filter((entry) => entry[0] !== donor)
          .map((entry): DonorMetaRelation => [
            ...entry,
            donorPartySums[entry[0]],
          ])
          .toSorted(
            ([, , sumsA], [, , sumsB]) =>
              sumPartySums(sumsB) - sumPartySums(sumsA),
          ),
      );
    });
  });

  // populate singular donor metadata
  Object.entries(donorMeta.donors).forEach(([donor, meta]) => {
    if (Object.keys(meta).length === 0) {
      // skip empty meta
      return;
    }

    processedMeta[donor] ??= {};
    if (meta.wiki) {
      processedMeta[donor].wiki = meta.wiki;
    }
    if (meta.interests) {
      processedMeta[donor].interests = meta.interests;
    }
  });

  await forEachConcurrent(
    Object.entries(processedMeta),
    FILE_WRITE_CONCURRENCY,
    async ([donor, meta]) => {
      if (Object.keys(meta).length === 0) {
        // skip empty meta
        return;
      }

      const fileName = path.join(
        donorMetaDir,
        `${donorIdFor(country, donor)}.json`,
      );

      await fs.writeFile(fileName, JSON.stringify(meta));
    },
  );
};

const prebuildStaticDonationJsons = async (
  country: CountryConfig,
  parties: Party[],
  donations: Donation[],
) => {
  const publicDataDir = path.join(WEB_PUBLIC_DATA_DIR, country.id);
  const byYearDataDir = path.join(publicDataDir, "donations/by-year");
  const byPartyDataDir = path.join(publicDataDir, "donations/by-party");
  const byDonorShardDataDir = path.join(publicDataDir, "donations/by-donor");

  await fs.mkdir(byYearDataDir, { recursive: true });
  await fs.mkdir(byPartyDataDir, { recursive: true });
  await fs.mkdir(byDonorShardDataDir, { recursive: true });

  const perYear: Record<string, Donation[]> = {};
  const perParty: Record<string, Donation[]> = {};
  const perDonorShard: Record<string, Donation[]> = {};

  country.years.forEach((year) => {
    perYear[year] ??= [];
  });
  parties.forEach((party) => {
    perParty[party[PartyField.Id]] ??= [];
  });

  for (const donation of donations) {
    perYear[donationYear(donation)].push(donation);
    if (!perParty[donation[DonationField.Receiver]]) {
      console.log(
        "No party found for donation",
        donation[DonationField.Receiver],
        donation,
      );
    }
    perParty[donation[DonationField.Receiver]].push(donation);

    // shard = payload byte 0 of the `dnr_` id (also embedded in `txn_` ids)
    const shard = donorShard(country, donation[DonationField.DonorName]);
    perDonorShard[shard] ??= [];
    perDonorShard[shard].push(donation);
  }

  const writeTasks: Array<{
    filePath: string;
    donations: Donation[];
    withDonorIds: boolean;
  }> = [
    ...Object.entries(perYear).map(([year, list]) => ({
      filePath: path.join(byYearDataDir, `${year}.json`),
      donations: list,
      withDonorIds: false,
    })),
    ...Object.entries(perParty).map(([party, list]) => ({
      filePath: path.join(byPartyDataDir, `${party}.json`),
      donations: list,
      withDonorIds: false,
    })),
    ...Object.entries(perDonorShard).map(([shard, list]) => ({
      filePath: path.join(byDonorShardDataDir, `${shard}.json`),
      donations: list,
      withDonorIds: true,
    })),
  ];

  // Serialize and write in bounded batches so peak heap and open FDs stay low
  // when multiple postprocess workers run in parallel.
  await forEachConcurrent(
    writeTasks,
    FILE_WRITE_CONCURRENCY,
    async ({ filePath, donations: bucket, withDonorIds }) => {
      const document = withDonorIds
        ? donationsToDonationsDocumentWithDonorIds(country, bucket)
        : donationsToDonationsDocumentWithoutDonorIds(country, bucket);
      await fs.writeFile(filePath, JSON.stringify(document));
    },
  );
};

/**
 * Permanent, server-only table resolving legacy SHA-1 donor ids to `dnr_` ids
 * for 308 redirects of old donor URLs. Must not be removed.
 */
const prebuildLegacyDonorIds = async (
  country: CountryConfig,
  donations: Donation[],
) => {
  const dir = path.join(WEB_PUBLIC_DATA_DIR, country.id, "legacy-donor-ids");
  await fs.mkdir(dir, { recursive: true });

  const table = buildLegacyDonorIdTable(
    country,
    donations.map((donation) => donation[DonationField.DonorName]),
  );

  await Promise.all(
    Object.entries(table).map(([file, entries]) =>
      fs.writeFile(path.join(dir, `${file}.json`), JSON.stringify(entries)),
    ),
  );
};

const buildDonorInterests = (
  donorMeta: DonorMetaSource,
): Record<string, DonorInterestAttribution[]> => {
  const result: Record<string, DonorInterestAttribution[]> = {};
  for (const [donor, meta] of Object.entries(donorMeta.donors)) {
    if (meta.interests && meta.interests.length > 0) {
      result[donor] = meta.interests;
    }
  }
  return result;
};

const postprocess = async (
  countryConfig: CountryConfig,
  donations: Donation[],
) => {
  const donorMetaPath = taskDataFile(countryConfig.code, "donor-meta.ts");
  const { default: donorMeta }: { default: DonorMetaSource } = await import(
    donorMetaPath
  );
  const sourceDonorMetaPath = path.join(
    import.meta.dirname,
    `./${countryConfig.code.toLowerCase()}/donor-meta.ts`,
  );
  let sourceDonorMeta = donorMeta;
  try {
    const mod: { donorMeta?: DonorMetaSource } = await import(
      sourceDonorMetaPath
    );
    if (mod.donorMeta) {
      sourceDonorMeta = mod.donorMeta;
    }
  } catch {
    // Fall back to prebuilt donorMeta if load-data/<cc>/donor-meta.ts is absent
  }
  const donorInterests = buildDonorInterests(sourceDonorMeta);
  const parties = await getPartiesForCountry(countryConfig.id);
  const partyIds = new Set(parties.map((party) => party[PartyField.Id]));
  const dataDir = path.join(DATA_COUNTRIES_DIR, countryConfig.id);

  await Promise.all([
    fs.writeFile(
      path.join(dataDir, "most-recent.ts"),
      jsonAsTsModuleWithType(
        JSON.stringify(buildMostRecentDonations(countryConfig, donations)),
        {
          name: "HistoryEntry[]",
          as: "HistoryEntry[]",
          import:
            'import type {HistoryEntry} from "../../queries/get-history";',
        },
      ),
    ),
    fs.writeFile(
      path.join(dataDir, "party-sums.ts"),
      jsonAsTsModuleWithType(
        JSON.stringify(buildPartySums(countryConfig, parties, donations)),
        {
          name: "PartyYearStatsByYear",
          import:
            "import type {PartyYearStatsByYear} from '../../loader/party-year-stats';",
        },
      ),
    ),
    fs.writeFile(
      path.join(dataDir, "party-donor-stats.ts"),
      jsonAsTsModuleWithType(
        JSON.stringify(
          buildPartyDonorStats(
            countryConfig,
            parties,
            donations,
            donorInterests,
          ),
        ),
        {
          name: "CountryPartyDonorStats",
          import:
            "import type {CountryPartyDonorStats} from '../../loader/party-donor-stats';",
        },
      ),
    ),
    fs.writeFile(
      path.join(dataDir, "year-donation-stats.ts"),
      jsonAsTsModuleWithType(
        JSON.stringify(
          computeYearDonationStats(donations, {
            years: countryConfig.years,
            parties: partyIds,
          }),
        ),
        {
          name: "CountryYearDonationStats",
          import:
            "import type {CountryYearDonationStats} from '../../loader/year-donation-stats';",
        },
      ),
    ),
    fs.writeFile(
      path.join(dataDir, "period-donor-stats.ts"),
      jsonAsTsModuleWithType(
        JSON.stringify(
          computePeriodDonorStats(donations, {
            years: countryConfig.years,
            legislativeYears: countryConfig.legislativeYears,
            parties: partyIds,
            pageStats: {
              partyList: parties,
              ...(hasFeature(countryConfig, Features.DonorInterests)
                ? { donorInterests }
                : {}),
              ...(hasFeature(countryConfig, Features.Origin)
                ? { originCountry: countryConfig }
                : {}),
            },
          }),
        ),
        {
          name: "CountryPeriodDonorStats",
          import:
            "import type {CountryPeriodDonorStats} from '../../loader/period-donor-stats';",
        },
      ),
    ),
    fs.writeFile(
      path.join(dataDir, "biggest-donors.ts"),
      jsonAsTsModuleWithType(
        JSON.stringify(buildBiggestDonors(countryConfig, donations)),
        {
          name: "BigDonor[]",
          import: "import type {BigDonor} from '../../loader/biggest-donors';",
        },
      ),
    ),
    fs.writeFile(
      path.join(dataDir, "wiki-donors.ts"),
      jsonAsTsModuleWithType(
        JSON.stringify(buildWikiDonors(countryConfig, donations, donorMeta)),
        {
          name: "BigDonor[]",
          import: "import type {BigDonor} from '../../loader/biggest-donors';",
        },
      ),
    ),
    fs.writeFile(
      path.join(dataDir, "biggest-donations.ts"),
      jsonAsTsModuleWithType(
        JSON.stringify(buildBiggestDonations(countryConfig, donations)),
        {
          name: "Donation[]",
          import:
            'import type { Donation } from "@donationwatch/core/types/donation";',
        },
      ),
    ),
    ...(Object.keys(donorInterests).length > 0
      ? [
          fs.writeFile(
            path.join(dataDir, "donor-interests.ts"),
            jsonAsTsModuleWithType(JSON.stringify(donorInterests), {
              name: "DonorInterestMap",
              import:
                "import type {DonorInterestMap} from '@donationwatch/core/types/interests';",
            }),
          ),
        ]
      : []),
  ]);

  const publicDataDir = path.join(WEB_PUBLIC_DATA_DIR, countryConfig.id);
  await fs.rm(publicDataDir, { force: true, recursive: true });
  await fs.mkdir(publicDataDir, { recursive: true });

  await Promise.all([
    prebuildStaticDonationJsons(countryConfig, parties, donations),
    prebuiltDonorIds(countryConfig, donations),
    prebuildWikipediaJsons(countryConfig),
    prebuildStaticNormalizationJsons(countryConfig),
    prebuildDonorMeta(countryConfig, donations, donorMeta),
    prebuildLegacyDonorIds(countryConfig, donations),
  ]);
};

/**
 * Postprocesses the countries from `--countries` / `--country`, or every
 * country without the flag. The data index always lists every country: it
 * reads the stored config and parties of the countries that are not selected.
 * The global biggest donations and donors need the donations of every
 * country, so a run with the flag does not write them.
 *
 * The `data:postprocess` script runs `data:ai-documentation` first: pnpm
 * appends the CLI flags to the last command of a script, and the AI
 * documentation reads no generated data.
 */
const main = async () => {
  const allCountries = [...COUNTRIES];
  const selected = new Set(getCliCountries() ?? allCountries);
  // keep the fixed country order, so ties in the global lists resolve the same way
  const countries = allCountries.filter((country) => selected.has(country));
  const isSubset = countries.length < allCountries.length;

  const [{ results: globalBiggest }] = await Promise.all([
    runCountryWorkers<void, GlobalBiggestCandidates>({
      countries,
      workerUrl: new URL(import.meta.url),
      input: undefined,
      failFast: true,
    }),
    postprocessGeojson(),
  ]);

  // after the workers, which create the data directory the index is written to
  await buildDataIndex(allCountries);

  if (isSubset) {
    console.log(
      `Postprocessed ${countries.join(", ")} only. Skipped the global biggest donations and donors (countries/global): run without --countries to update them.`,
    );
  } else {
    await writeGlobalBiggestFiles(
      countries.map((country) => globalBiggest.get(country)!),
    );
  }
};

if (isMainThread) {
  await main();
} else {
  await serveCountryWorker<void, GlobalBiggestCandidates>(async (country) => {
    const [countryConfig, countryDonations] = await Promise.all([
      getCountryConfig(country),
      loadDonations(country),
    ]);
    const globalBiggest = buildGlobalBiggestCandidates(
      countryConfig,
      countryDonations,
    );
    await postprocess(countryConfig, countryDonations);
    return globalBiggest;
  });
}
