import { TrackedCountry } from "@donationwatch/core/types/country";
import { describe, expect, test, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { getWikiArticles } from "./wiki";

describe("getWikiArticles", () => {
  test("returns articles map for an existing country", async () => {
    const { articles } = await getWikiArticles(TrackedCountry.germany);
    const entries = Object.entries(articles);

    expect(entries.length).toBeGreaterThan(0);
    expect(typeof entries[0]?.[1]).toBe("string");
  });

  test("rejects when country has no wikipedia-articles module", async () => {
    await expect(
      getWikiArticles("nonexistent" as TrackedCountry),
    ).rejects.toThrow();
  });
});
