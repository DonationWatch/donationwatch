import { BASE_URL } from "@donationwatch/core/utils/config";
import { CONST_LOCALES } from "@donationwatch/core/utils/locales";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import sitemap from "@/app/sitemap";

describe("sitemap", () => {
  it("does not include /donors URLs for countries without donor feature (e.g. France)", async () => {
    const urls = await sitemap({ id: Promise.resolve("en") });
    const locs = urls.map((entry) => entry.url);

    // France does not have the Donors feature
    const franceDonorUrls = locs.filter(
      (url) => url.includes("/france/") && url.endsWith("/donors"),
    );
    expect(franceDonorUrls).toHaveLength(0);

    // Specifically check legislative years
    expect(
      locs.some((url) =>
        url.includes("https://donation.watch/en/france/2023-2027/donors"),
      ),
    ).toBe(false);

    // A country with donor feature (e.g. Germany) should have /donors URLs
    const germanyDonorUrls = locs.filter(
      (url) => url.includes("/germany/") && url.endsWith("/donors"),
    );
    expect(germanyDonorUrls.length).toBeGreaterThan(0);
  });

  it("contains no duplicate URLs and excludes bar-chart-race for countries without Features.Date", async () => {
    const urls = await sitemap({ id: Promise.resolve("en") });
    const locs = urls.map((entry) => entry.url);

    expect(new Set(locs).size).toBe(locs.length);
    expect(locs).toContain("https://donation.watch/en/about");
    expect(locs).toContain("https://donation.watch/en/other-countries");
    expect(locs).toContain(
      "https://donation.watch/en/germany/tools/bar-chart-race",
    );
    expect(locs).not.toContain(
      "https://donation.watch/en/france/tools/bar-chart-race",
    );
    expect(locs).not.toContain(
      "https://donation.watch/en/europeanunion/tools/bar-chart-race",
    );
  });

  it("excludes /changes, party /origin/overview, and /timeline (except for countries without Features.Donors) and clamps lastModified", async () => {
    const urls = await sitemap({ id: Promise.resolve("en") });
    const locs = urls.map((entry) => entry.url);

    expect(locs.filter((url) => url.endsWith("/changes"))).toHaveLength(0);
    expect(
      locs.filter(
        (url) => url.includes("/party/") && url.endsWith("/origin/overview"),
      ),
    ).toHaveLength(0);

    // Countries with Features.Donors should not include /timeline
    expect(
      locs.filter(
        (url) => url.includes("/germany/") && url.endsWith("/timeline"),
      ),
    ).toHaveLength(0);
    expect(
      locs.filter(
        (url) => url.includes("/unitedkingdom/") && url.endsWith("/timeline"),
      ),
    ).toHaveLength(0);

    // Countries without Features.Donors (e.g. France, Sweden) keep /party/*/timeline as their primary party page
    expect(
      locs.filter(
        (url) => url.includes("/france/party/") && url.endsWith("/timeline"),
      ).length,
    ).toBeGreaterThan(0);
    expect(
      locs.filter(
        (url) => url.includes("/sweden/party/") && url.endsWith("/timeline"),
      ).length,
    ).toBeGreaterThan(0);

    const minTimestamp = new Date("2026-11-22T00:00:00.000Z").getTime();
    for (const entry of urls) {
      expect(entry.lastModified).toBeInstanceOf(Date);
      expect((entry.lastModified as Date).getTime()).toBeGreaterThanOrEqual(
        minTimestamp,
      );
    }

    // Static pages should use the pinned minimum date rather than drifting to build time
    for (const staticPath of [
      "/about",
      "/other-countries",
      "/enterprise",
      "/fun",
    ]) {
      const entry = urls.find(
        (item) => item.url === `${BASE_URL}/en${staticPath}`,
      );
      expect(entry).toBeDefined();
      expect((entry!.lastModified as Date).getTime()).toBe(minTimestamp);
    }
  });

  it("lists every locale from CONST_LOCALES in public/sitemap_index.xml", () => {
    const xml = readFileSync(
      path.join(process.cwd(), "public/sitemap_index.xml"),
      "utf8",
    );

    for (const locale of CONST_LOCALES) {
      expect(xml).toContain(`<loc>${BASE_URL}/sitemap/${locale}.xml</loc>`);
    }
  });
});
