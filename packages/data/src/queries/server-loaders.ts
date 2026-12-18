import "server-only";
import type { DonationsDocument } from "@donationwatch/core/lib/api/donations-document";
import type { TrackedCountry } from "@donationwatch/core/types/country";
import type { Donation } from "@donationwatch/core/types/donation";
import type { DonorMeta } from "@donationwatch/core/types/donor";
import type { DonorId } from "@donationwatch/core/utils/entity-id";

import { BASE_URL, IS_PROD } from "@donationwatch/core/utils/config";
import {
  legacyDonorIdLookup,
  parseId,
} from "@donationwatch/core/utils/entity-id";
import { getCloudflareContext } from "@opennextjs/cloudflare";

import type { FoundDonation } from "./donation-lookup";
import type { CountryPartyDonorStats } from "./get-party-donor-stats";
import type { CountryPeriodDonorStats } from "./get-period-donor-stats";

import {
  findDonationInShard,
  findDonorDonationsInShard,
  legacyDonorIdFromTable,
} from "./donation-lookup";

/**
 * CF ASSETS binding aware fetcher for server-side data loading.
 */
async function loadServerData<T>(path: string): Promise<T> {
  let response: Response;

  if (IS_PROD) {
    const context = await getCloudflareContext({ async: true });
    const env = context.env as {
      ASSETS: { fetch: (input: Request) => Promise<Response> };
    };
    response = await env.ASSETS.fetch(
      new Request(`https://assets.local${path}`),
    );
  } else {
    response = await fetch(new URL(path, BASE_URL));
  }

  if (!response.ok) {
    throw new Error(`Network response was not ok: ${response.status}`, {
      cause: response,
    });
  }

  return response.json();
}

const donorShardPath = (country: TrackedCountry, shard: string) =>
  `/data/${country}/donations/by-donor/${shard}.json`;

export async function getDonationsByDonorId(
  country: TrackedCountry,
  donorId: string,
): Promise<Donation[]> {
  const parsed = parseId(donorId, "dnr");
  if (!parsed) return [];

  try {
    const data = await loadServerData<DonationsDocument>(
      donorShardPath(country, parsed.shard),
    );
    return data ? findDonorDonationsInShard(data, parsed.canonical) : [];
  } catch {
    console.error("Error fetching donations by donor id:", donorId);
    return [];
  }
}

export async function getDonorMeta(
  country: TrackedCountry,
  donorId: string,
): Promise<DonorMeta> {
  try {
    const path = `/data/${country}/donor-meta/${donorId}.json`;
    const data = await loadServerData<DonorMeta>(path);
    return data ?? {};
  } catch {
    console.error("Error fetching donor meta:", donorId);
    return {};
  }
}

/**
 * Resolve a donation by its `txn_` id: the id names the country and the
 * donor shard, so only that one shard is loaded. `null` if not found.
 */
export async function getDonationById(
  txnId: string,
): Promise<FoundDonation | null> {
  const parsed = parseId(txnId, "txn");
  if (!parsed) return null;

  try {
    const data = await loadServerData<DonationsDocument>(
      donorShardPath(parsed.country, parsed.shard),
    );
    return data ? findDonationInShard(data, parsed.canonical) : null;
  } catch {
    console.error("Error fetching donation by id:", txnId);
    return null;
  }
}

/**
 * Resolve a legacy SHA-1 donor id (old donor URLs) to its `dnr_` id via the
 * server-only `legacy-donor-ids` table. Only read for 40-hex ids.
 */
export async function resolveLegacyDonor(
  country: TrackedCountry,
  sha1: string,
): Promise<DonorId | null> {
  try {
    const { file } = legacyDonorIdLookup(sha1);
    const table = await loadServerData<Record<string, string>>(
      `/data/${country}/legacy-donor-ids/${file}.json`,
    );
    return legacyDonorIdFromTable(country, sha1, table);
  } catch {
    console.error("Error resolving legacy donor id:", sha1);
    return null;
  }
}

export interface WikiArticleExtract {
  extract: string;
}

export async function getWikiArticle(
  country: TrackedCountry,
  pageId: number,
): Promise<string | undefined> {
  try {
    const data = await loadServerData<WikiArticleExtract>(
      `/data/${country}/wikipedia/by-pageId/${pageId}.json`,
    );
    return data?.extract;
  } catch {
    return undefined;
  }
}

export function getPartyDonorStats(
  country: TrackedCountry,
): Promise<CountryPartyDonorStats> {
  return loadServerData<CountryPartyDonorStats>(
    `/data/${country}/party-donor-stats.json`,
  );
}

export function getCountryPeriodDonorStats(
  country: TrackedCountry,
): Promise<CountryPeriodDonorStats> {
  return loadServerData<CountryPeriodDonorStats>(
    `/data/${country}/period-donor-stats.json`,
  );
}
