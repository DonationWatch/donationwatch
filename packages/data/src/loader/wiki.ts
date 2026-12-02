import "server-only";
import type { Country } from "@donationwatch/core/utils/countries";

export const getWikiArticles = (
  country: Country,
): Promise<{ articles: Record<number, string> }> =>
  import(`../countries/${country}/wikipedia-articles.ts`).then(
    (module) => module.default,
  );

export const getWikiArticle = async (
  country: Country,
  pageId: number,
): Promise<string | undefined> => {
  try {
    const { articles } = await getWikiArticles(country);
    return articles[pageId];
  } catch {
    return undefined;
  }
};
