import type { TrackedCountry } from "@donationwatch/core/types/country";

import { CONTACT_MAIL, PROD_URL } from "@donationwatch/core/utils/config";
import fs from "fs/promises";
import path from "path";
import { pathToFileURL } from "url";

import { DATA_COUNTRIES_DIR } from "../paths";
import { jsonAsTsModule } from "../utils";

const DATA_DIR = DATA_COUNTRIES_DIR;

export const readExistingWikipediaArticles = async (
  countryId: TrackedCountry,
): Promise<Record<number, string>> => {
  const filePath = path.join(DATA_DIR, `${countryId}/wikipedia-articles.ts`);
  try {
    const mod = (await import(
      `${pathToFileURL(filePath).href}?t=${Date.now()}`
    )) as { default?: { articles?: Record<string, string> } };
    const articles = mod.default?.articles ?? {};
    const result: Record<number, string> = {};
    for (const [id, text] of Object.entries(articles)) {
      const numericId = Number.parseInt(id, 10);
      if (!Number.isNaN(numericId) && typeof text === "string") {
        result[numericId] = text;
      }
    }
    return result;
  } catch {
    return {};
  }
};

export const writeWikipediaArticles = async (
  countryId: TrackedCountry,
  articles: Record<number, string>,
) => {
  await fs.writeFile(
    path.join(DATA_DIR, `${countryId}/wikipedia-articles.ts`),
    jsonAsTsModule(JSON.stringify({ articles })),
    { encoding: "utf8" },
  );
};

const USER_AGENT = `DonationWatch/0.1 (${PROD_URL}; ${CONTACT_MAIL}) Node.js/${process.version}`;

const okFetchJson = (url: string) =>
  fetch(url, {
    headers: {
      "User-Agent": USER_AGENT,
      "Api-User-Agent": USER_AGENT,
    },
  }).then((resp) => {
    if (!resp.ok) throw new Error(`Unable to load ${url}: ${resp.status}`);
    return resp.json();
  });

export interface WikipediaExtractResult {
  pageId: number;
  title: string;
  extract: string;
}

const WIKI_EXTRACT_BATCH_SIZE = 20;

export const loadWikipediaPageExtractsBatch = async (
  wikiCountry: string,
  pageIds: number[],
): Promise<WikipediaExtractResult[]> => {
  const uniqueIds = [...new Set(pageIds)];
  const results: WikipediaExtractResult[] = [];

  for (let i = 0; i < uniqueIds.length; i += WIKI_EXTRACT_BATCH_SIZE) {
    const batch = uniqueIds.slice(i, i + WIKI_EXTRACT_BATCH_SIZE);
    const url = `https://${wikiCountry}.wikipedia.org/w/api.php?action=query&prop=extracts&exintro&explaintext&exlimit=${batch.length}&format=json&pageids=${batch.join("|")}`;
    try {
      const json = (await okFetchJson(url)) as {
        query?: {
          pages?: Record<
            string,
            { pageid?: number; title?: string; extract?: string }
          >;
        };
      };

      const pages = json.query?.pages ?? {};
      for (const page of Object.values(pages)) {
        if (!page.pageid || !page.extract) continue;
        const extract = page.extract.split("\n\n")[0];
        if (!extract) continue;
        results.push({
          pageId: page.pageid,
          title: page.title ?? "",
          extract,
        });
      }
    } catch (e) {
      console.error(`Failed loading wikipedia batch (${batch.join(",")})`, e);
    }
  }

  return results;
};

// get the short description for a given wikipedia page
export const loadWikipediaPageExtract = async (
  wikiCountry: string,
  pageId: number,
): Promise<[number, string] | undefined> => {
  const [first] = await loadWikipediaPageExtractsBatch(wikiCountry, [pageId]);
  if (!first) return undefined;
  return [first.pageId, first.extract];
};
