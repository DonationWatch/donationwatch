import "server-only";
import type { TrackedCountry } from "@donationwatch/core/types/country";

export const getWikiArticles = (
  country: TrackedCountry,
): Promise<{ articles: Record<number, string> }> =>
  import(`@donationwatch/data/countries/${country}/wikipedia-articles`).then(
    (module) => module.default,
  );

export const getWikiArticle = async (
  country: TrackedCountry,
  pageId: number,
): Promise<string | undefined> => {
  try {
    const { articles } = await getWikiArticles(country);
    return articles[pageId];
  } catch {
    return undefined;
  }
};
