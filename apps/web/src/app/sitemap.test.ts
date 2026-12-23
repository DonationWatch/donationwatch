import { BASE_URL } from "@donationwatch/core/utils/config";
import { COUNTRIES } from "@donationwatch/core/utils/countries";
import { Features, hasFeature } from "@donationwatch/core/utils/features";
import { CONST_LOCALES } from "@donationwatch/core/utils/locales";
import { getCountryConfig } from "@donationwatch/data/queries/get-country-config";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import sitemap from "@/app/sitemap";

describe("sitemap", () => {
  it("does not include period /donors URLs for countries without donor feature (e.g. France)", async () => {
    const urls = await sitemap({ id: Promise.resolve("en") });
    const locs = urls.map((entry) => entry.url);

    // France does not have the Donors feature
    const franceDonorUrls = locs.filter((url) =>
      /\/france\/[\d-]+\/donors$/.test(url),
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

  it("lists soccer-fields only for countries with Features.Donors", async () => {
    const urls = await sitemap({ id: Promise.resolve("en") });
    const countries = [...COUNTRIES];
    const listed = countries.filter((country) =>
      urls.some(({ url }) =>
        url.endsWith(`/en/${country}/tools/soccer-fields`),
      ),
    );
    const configs = await Promise.all(
      countries.map((country) => getCountryConfig(country)),
    );

    expect(listed).toContain("germany");
    expect(listed).toEqual(
      configs
        .filter((config) => hasFeature(config, Features.Donors))
        .map(({ id }) => id),
    );
  });

  it("lists /donors as the only party page, excludes /changes, /timeline and party /origin/overview, and clamps lastModified", async () => {
    const urls = await sitemap({ id: Promise.resolve("en") });
    const locs = urls.map((entry) => entry.url);

    expect(locs.filter((url) => url.endsWith("/changes"))).toHaveLength(0);
    expect(
      locs.filter(
        (url) => url.includes("/party/") && url.endsWith("/origin/overview"),
      ),
    ).toHaveLength(0);

    expect(locs.filter((url) => url.endsWith("/timeline"))).toHaveLength(0);

    // Also for countries without Features.Donors (France, Sweden)
    for (const country of ["germany", "unitedkingdom", "france", "sweden"]) {
      const partyUrls = locs.filter((url) =>
        url.includes(`/${country}/party/`),
      );
      expect(partyUrls.length).toBeGreaterThan(0);
      expect(partyUrls.every((url) => url.endsWith("/donors"))).toBe(true);
    }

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
