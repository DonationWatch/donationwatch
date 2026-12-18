import "server-only";
import type { TrackedCountry } from "@donationwatch/core/types/country";

// Used by data-pipeline at build/postprocess time only.
// Web routes must read per-pageId extracts from ASSETS via `getWikiArticle`
// in `@donationwatch/data/queries/server-loaders` so wikipedia-articles.ts is
// never bundled into the Worker.
export const getWikiArticles = (
  country: TrackedCountry,
): Promise<{ articles: Record<number, string> }> =>
  import(`@donationwatch/data/countries/${country}/wikipedia-articles`).then(
    (module) => module.default,
  );
