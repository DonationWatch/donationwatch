import type { CountryConfig } from "@donationwatch/core/types/country-config";
import type { Country } from "@donationwatch/core/utils/countries";
import type { DonorMetaDefinition } from "@donationwatch/core/utils/types";

import { PartyField } from "@donationwatch/core/types/party";
import { getParties } from "@donationwatch/data/loader/parties";
import { getCountryConfig } from "@donationwatch/data/queries/get-country-config";

import { loaders } from "../load-data/loaders";
import { hasCliFlag, promptCountries } from "../utils";
import {
  loadWikipediaPageExtractsBatch,
  readExistingWikipediaArticles,
  writeWikipediaArticles,
} from "./util";

const populateDonationWikipediaData = async (
  country: CountryConfig,
  donorMeta: DonorMetaDefinition,
  forceRefresh: boolean,
) => {
  const wikiCountry = country.wikiCountry;
  const existingArticles = forceRefresh
    ? {}
    : await readExistingWikipediaArticles(country.id);

  const pageIdToNames = new Map<number, string[]>();
  const addRef = (pageId: number, label: string) => {
    const list = pageIdToNames.get(pageId) ?? [];
    list.push(label);
    pageIdToNames.set(pageId, list);
  };

  for (const [donorName, meta] of Object.entries(donorMeta.donors)) {
    if (meta.wiki) addRef(meta.wiki, donorName);
  }

  for (const party of await getParties(country.id)) {
    const partyWiki = party[PartyField.Wiki];
    if (partyWiki) addRef(partyWiki, `party:${party[PartyField.Name]}`);
  }

  const allPageIds = [...pageIdToNames.keys()];
  const missingPageIds = allPageIds.filter((id) => !existingArticles[id]);

  const articles: Record<number, string> = {};
  for (const id of allPageIds) {
    if (existingArticles[id]) {
      articles[id] = existingArticles[id];
    }
  }

  console.log(
    `[${country.code}] Wikipedia sync: ${allPageIds.length} total IDs (${allPageIds.length - missingPageIds.length} cached, ${missingPageIds.length} to fetch${forceRefresh ? ", --force" : ""})`,
  );

  if (missingPageIds.length > 0) {
    const fetched = await loadWikipediaPageExtractsBatch(
      wikiCountry,
      missingPageIds,
    );
    const fetchedIds = new Set<number>();
    for (const item of fetched) {
      articles[item.pageId] = item.extract;
      fetchedIds.add(item.pageId);
      const names = pageIdToNames.get(item.pageId)?.join(", ") ?? "";
      const lead = item.extract.slice(0, 120).replace(/\n/g, " ");
      console.log(`  + ${item.pageId} (${names}) -> ${item.title} :: ${lead}`);
    }
    const notFound = missingPageIds.filter((id) => !fetchedIds.has(id));
    if (notFound.length > 0) {
      console.warn(
        `  ! Missing/empty Wikipedia extract for pageIds: ${notFound.join(", ")}`,
      );
    }
  }

  await writeWikipediaArticles(country.id, articles);
};

const forceRefresh = hasCliFlag("force");
const useCountries = await promptCountries(
  "What country to load wikipedia articles for?",
);

const main = async () => {
  const targets = useCountries.map<[Country, DonorMetaDefinition]>((c) => [
    c,
    loaders[c].donorMeta,
  ]);

  for (const [country, donorIds] of targets) {
    const countryConfig = await getCountryConfig(country);
    await populateDonationWikipediaData(countryConfig, donorIds, forceRefresh);
  }
};

void main();
