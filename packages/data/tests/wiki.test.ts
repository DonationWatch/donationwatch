import { Country } from "@donationwatch/core/utils/countries";
import { describe, expect, test, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { getWikiArticle, getWikiArticles } from "../src/loader/wiki";

describe("getWikiArticle", () => {
  test("returns article extract for an existing country and pageId", async () => {
    const { articles } = await getWikiArticles(Country.germany);
    const [firstId, firstExtract] = Object.entries(articles)[0];

    const result = await getWikiArticle(Country.germany, Number(firstId));
    expect(result).toBe(firstExtract);
  });

  test("returns undefined for an unknown pageId", async () => {
    const result = await getWikiArticle(Country.germany, -1);
    expect(result).toBeUndefined();
  });

  test("returns undefined when country has no wikipedia-articles module", async () => {
    const result = await getWikiArticle("nonexistent" as Country, 123);
    expect(result).toBeUndefined();
  });
});
