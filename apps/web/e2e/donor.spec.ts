import type { BrowserBasedLocale } from "@donationwatch/core/utils/locales";

import { TrackedCountry } from "@donationwatch/core/types/country";
import { makeBrand } from "@donationwatch/core/utils/brand";
import {
  DONOR_WITH_UBOs,
  DONOR_WITH_WIKIPEDIA_ARTICLE,
} from "@donationwatch/core/utils/config";
import { generateDonorId } from "@donationwatch/core/utils/entity-id";
import { formatAnd } from "@donationwatch/core/utils/formatter";
import { sha1Sync } from "@donationwatch/core/utils/hash";
import { expect } from "@playwright/test";

import { test } from "./util/fixture";

test.describe("Donor page", () => {
  test("works as expected", async ({
    page,
    donorPage,
    baseURL,
    accessibility,
    meta,
    locale,
  }) => {
    await page.goto(
      `${baseURL}/germany/donor/${generateDonorId(TrackedCountry.germany, DONOR_WITH_WIKIPEDIA_ARTICLE)}`,
    );

    await test.step("wikipedia article loads", async () => {
      await expect(donorPage.wikiQuote).toBeVisible();
      await expect(donorPage.donorName).toBeVisible();
      await expect(donorPage.pageTitle).toBeVisible();
    });

    await test.step("is accessible", async () => {
      await accessibility.check();
    });

    await test.step("has correct meta", async () => {
      await meta.expectConfigured(
        DONOR_WITH_WIKIPEDIA_ARTICLE,
        `/${locale}/germany/donors/${generateDonorId(TrackedCountry.germany, DONOR_WITH_WIKIPEDIA_ARTICLE)}.png`,
      );
      await meta.expectIndexed();
    });

    await test.step("shows the donor's share of each party's donations", async () => {
      const rows = donorPage.partyWeightRows;
      await expect.poll(() => rows.count()).toBeGreaterThan(0);
      await expect(rows.first().getByRole("link")).toHaveAttribute(
        "href",
        new RegExp(`^/${locale}/germany/party/[^/]+`),
      );
      // at least one year in which the donor gave to the party
      await expect(rows.first().locator("td[title]").first()).toHaveText(
        /^[<\d.]+\s?%$/,
      );
    });

    await test.step("donation table loads", async () => {
      await expect
        .poll(() => donorPage.changesTable.rows.count())
        .toBeGreaterThan(0);

      await test.step("is accessible", async () => {
        await accessibility.check();
      });
    });
  });

  test("shows UBOs if known", async ({
    page,
    donorPage,
    baseURL,
    accessibility,
    meta,
    locale,
  }) => {
    await page.goto(
      `${baseURL}/germany/donor/${generateDonorId(TrackedCountry.germany, DONOR_WITH_UBOs)}`,
    );

    await meta.expectNoIndex();

    await expect(donorPage.uboText).toHaveText(
      // Branded as BrowserBasedLocale to satisfy formatter types in tests.
      formatAnd(makeBrand<BrowserBasedLocale>(locale), [
        "Fake UBO 1",
        "Fake UBO 2",
      ]),
    );

    await test.step("is accessible", async () => {
      await accessibility.check();
    });
  });

  test("country with DonationType feature shows donation type section", async ({
    baseURL,
    page,
    donorPage,
  }) => {
    await page.goto(
      `${baseURL}/latvia/donor/${generateDonorId(TrackedCountry.latvia, DONOR_WITH_WIKIPEDIA_ARTICLE)}`,
    );

    await donorPage.donationTypeSankey.expectHasFeature();
  });

  test("loads aggregate donor page for countries without named donors feature", async ({
    baseURL,
    page,
    donorPage,
  }) => {
    const response = await page.goto(
      `${baseURL}/france/donor/${generateDonorId(TrackedCountry.france, DONOR_WITH_WIKIPEDIA_ARTICLE)}`,
    );

    expect(response?.status()).toBe(200);
    await expect
      .poll(() => donorPage.changesTable.rows.count())
      .toBeGreaterThan(0);
  });

  test.describe("stable donor ids", () => {
    const donorId = generateDonorId(
      TrackedCountry.germany,
      DONOR_WITH_WIKIPEDIA_ARTICLE,
    );

    test("legacy sha1 donor URL redirects permanently, keeping the query string", async ({
      page,
      baseURL,
    }) => {
      const legacyId = sha1Sync(DONOR_WITH_WIKIPEDIA_ARTICLE);
      const response = await page.request.get(
        `${baseURL}/germany/donor/${legacyId}?ref=test`,
        { maxRedirects: 0 },
      );
      expect(response.status()).toBe(308);
      expect(response.headers()["cache-control"]).toBe(
        "public, max-age=86400, s-maxage=31536000",
      );
      expect(response.headers()["location"]).toContain(
        `/germany/donor/${donorId}?ref=test`,
      );
    });

    test("hand-typed id redirects to the canonical id", async ({
      page,
      baseURL,
    }) => {
      const response = await page.request.get(
        `${baseURL}/germany/donor/${donorId.toUpperCase().replace(/_/g, "-")}`,
        { maxRedirects: 0 },
      );
      expect(response.status()).toBe(308);
      expect(response.headers()["cache-control"]).toBe(
        "public, max-age=86400, s-maxage=31536000",
      );
      expect(response.headers()["location"]).toContain(
        `/germany/donor/${donorId}`,
      );
    });

    test("country-free donor URL redirects to the full donor page", async ({
      page,
      baseURL,
      locale,
    }) => {
      const response = await page.request.get(`${baseURL}/donor/${donorId}`, {
        maxRedirects: 0,
      });
      expect(response.status()).toBe(308);
      expect(response.headers()["cache-control"]).toBe(
        "public, max-age=86400, s-maxage=31536000",
      );
      expect(response.headers()["location"]).toContain(
        `/${locale}/germany/donor/${donorId}`,
      );
    });

    test("another country's donor id is not found", async ({
      page,
      baseURL,
    }) => {
      const response = await page.goto(`${baseURL}/austria/donor/${donorId}`);
      expect(response?.status()).toBe(404);
    });
  });
});
