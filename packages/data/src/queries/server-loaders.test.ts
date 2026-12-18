import { TrackedCountry } from "@donationwatch/core/types/country";
import { afterEach, describe, expect, test, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  getCountryPeriodDonorStats,
  getPartyDonorStats,
  getWikiArticle,
} from "./server-loaders";

describe("server-loaders ASSETS queries", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  test("getWikiArticle fetches the per-pageId JSON and returns its extract", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ extract: "German political party." }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const result = await getWikiArticle(TrackedCountry.germany, 42);

    expect(result).toBe("German political party.");
    expect(fetchSpy).toHaveBeenCalledOnce();
    const requestUrl = fetchSpy.mock.calls[0]?.[0];
    expect(requestUrl instanceof URL ? requestUrl.pathname : "").toBe(
      "/data/germany/wikipedia/by-pageId/42.json",
    );
  });

  test("getWikiArticle returns undefined when the asset is missing", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response("Not found", { status: 404 }),
    );

    const result = await getWikiArticle(TrackedCountry.germany, -1);

    expect(result).toBeUndefined();
  });

  test("getPartyDonorStats fetches party-donor-stats.json for the country", async () => {
    const stats = { CDU: { donorCount: 10 } };
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify(stats), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const result = await getPartyDonorStats(TrackedCountry.germany);

    expect(result).toEqual(stats);
    const requestUrl = fetchSpy.mock.calls[0]?.[0];
    expect(requestUrl instanceof URL ? requestUrl.pathname : "").toBe(
      "/data/germany/party-donor-stats.json",
    );
  });

  test("getPartyDonorStats rejects when the asset fetch fails", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response("Not found", { status: 404 }),
    );

    await expect(getPartyDonorStats(TrackedCountry.germany)).rejects.toThrow();
  });

  test("getCountryPeriodDonorStats fetches period-donor-stats.json for the country", async () => {
    const stats = { "2024": { donorCount: 25 } };
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify(stats), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const result = await getCountryPeriodDonorStats(TrackedCountry.germany);

    expect(result).toEqual(stats);
    const requestUrl = fetchSpy.mock.calls[0]?.[0];
    expect(requestUrl instanceof URL ? requestUrl.pathname : "").toBe(
      "/data/germany/period-donor-stats.json",
    );
  });

  test("getCountryPeriodDonorStats rejects when the asset fetch fails", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response("Not found", { status: 404 }),
    );

    await expect(
      getCountryPeriodDonorStats(TrackedCountry.germany),
    ).rejects.toThrow();
  });
});
