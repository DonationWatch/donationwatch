import type { Page } from "@playwright/test";

import { TrackedCountry } from "@donationwatch/core/types/country";
import { DONOR_WITH_WIKIPEDIA_ARTICLE } from "@donationwatch/core/utils/config";
import { generateDonorId } from "@donationwatch/core/utils/entity-id";
import { expect } from "@playwright/test";
import { globSync } from "node:fs";
import path from "node:path";

import { inspectServerHtml } from "../scripts/inspect-server-html";
import { test } from "./util/fixture";

/**
 * The HTML the server sends, read without JavaScript (as by a crawler or a
 * link preview): every page type renders exactly one `h1` and a lead
 * paragraph after it. The hydrated page is covered by the other specs.
 *
 * Under `next dev` the page body streams into a hidden `<div id="S:0">` that
 * only a script moves into place, so this asserts what the HTML contains, not
 * what is visible.
 */

const COUNTRY = TrackedCountry.germany;
const YEAR = 2023;
const PARTY = "CSU";
const DONOR = generateDonorId(COUNTRY, DONOR_WITH_WIKIPEDIA_ARTICLE);
type PageCheck = {
  path: string;
  /** Finds the page URL at run time, for ids the spec cannot compute. */
  resolveUrl?: (page: Page, baseURL: string) => Promise<string>;
  fixme?: string;
};

/** A donation page, linked from the country page's latest donations. */
const linkedDonationUrl = async (page: Page, baseURL: string) => {
  await page.goto(`${baseURL}/${COUNTRY}`);
  const donationLink = page.locator('a[href*="/donation/txn_"]').first();
  await expect(
    donationLink,
    "the country page links to a donation",
  ).toHaveAttribute("href", /\/donation\/txn_/);
  const href = (await donationLink.getAttribute("href")) ?? "";
  return new URL(href, baseURL).toString();
};

/**
 * One URL per `page.tsx` route under `src/app`, keyed by the route.
 * Redirecting routes are checked at their target.
 */
const PAGES: Record<string, PageCheck> = {
  "[locale]": { path: "" },
  "[locale]/about": { path: "/about" },
  "[locale]/enterprise": { path: "/enterprise" },
  "[locale]/fun": { path: "/fun" },
  "[locale]/imprint": { path: "/imprint" },
  "[locale]/privacy": { path: "/privacy" },
  "[locale]/other-countries": { path: "/other-countries" },
  "[locale]/donor/[donorId]": { path: `/donor/${DONOR}` },
  "[locale]/donation/[donationId]": {
    path: "/donation/[donationId]",
    resolveUrl: linkedDonationUrl,
  },
  "[locale]/[country]": {
    path: `/${COUNTRY}`,
    fixme: "no lead paragraph: the h1 is followed by the most recent year card",
  },
  "[locale]/[country]/methodology": { path: `/${COUNTRY}/methodology` },
  "[locale]/[country]/transparency": { path: `/${COUNTRY}/transparency` },
  "[locale]/[country]/tools/bar-chart-race": {
    path: `/${COUNTRY}/tools/bar-chart-race`,
  },
  "[locale]/[country]/tools/compare": { path: `/${COUNTRY}/tools/compare` },
  "[locale]/[country]/tools/data": { path: `/${COUNTRY}/tools/data` },
  "[locale]/[country]/donor/[donorId]": {
    path: `/${COUNTRY}/donor/${DONOR}`,
  },
  "[locale]/[country]/[years]": { path: `/${COUNTRY}/${YEAR}` },
  "[locale]/[country]/[years]/overview": {
    path: `/${COUNTRY}/${YEAR}/overview`,
  },
  "[locale]/[country]/[years]/changes": { path: `/${COUNTRY}/${YEAR}/changes` },
  "[locale]/[country]/[years]/donors": { path: `/${COUNTRY}/${YEAR}/donors` },
  "[locale]/[country]/[years]/timeline": {
    path: `/${COUNTRY}/${YEAR}/timeline`,
    fixme: "the h1 and lead render only on the client",
  },
  "[locale]/[country]/[years]/origin": {
    path: `/${COUNTRY}/${YEAR}/origin`,
    fixme: "redirects to origin/overview, whose h1 renders only on the client",
  },
  "[locale]/[country]/[years]/origin/overview": {
    path: `/${COUNTRY}/${YEAR}/origin/overview`,
    fixme: "the h1 and lead render only on the client",
  },
  "[locale]/[country]/party/[partyId]": {
    path: `/${COUNTRY}/party/${PARTY}`,
  },
  "[locale]/[country]/party/[partyId]/changes": {
    path: `/${COUNTRY}/party/${PARTY}/changes`,
  },
  "[locale]/[country]/party/[partyId]/donors": {
    path: `/${COUNTRY}/party/${PARTY}/donors`,
  },
  "[locale]/[country]/party/[partyId]/timeline": {
    path: `/${COUNTRY}/party/${PARTY}/timeline`,
  },
  "[locale]/[country]/party/[partyId]/origin": {
    path: `/${COUNTRY}/party/${PARTY}/origin`,
  },
  "[locale]/[country]/party/[partyId]/origin/overview": {
    path: `/${COUNTRY}/party/${PARTY}/origin/overview`,
  },
};

const APP_DIR = path.join(import.meta.dirname, "../src/app");

test.describe("Server HTML (JavaScript disabled)", () => {
  test.use({ javaScriptEnabled: false });

  test("covers every page route", () => {
    const routes = globSync("**/page.tsx", { cwd: APP_DIR })
      .map((file) => path.dirname(file).split(path.sep).join("/"))
      .toSorted();

    expect(
      Object.keys(PAGES).toSorted(),
      "add new page routes to PAGES in e2e/server-html.spec.ts",
    ).toEqual(routes);
  });

  for (const [route, check] of Object.entries(PAGES)) {
    test(`${route} has one h1 and a lead`, async ({ page, baseURL }) => {
      test.fixme(!!check.fixme, check.fixme);

      const base = baseURL ?? "";
      const url = check.resolveUrl
        ? await check.resolveUrl(page, base)
        : `${base}${check.path}`;
      const response = await page.goto(url);
      expect(response?.status()).toBe(200);

      const report = inspectServerHtml(await page.content());
      expect(report.h1, "exactly one h1").toHaveLength(1);
      expect(report.h1[0]).toMatch(/\S/);
      expect(
        report.lead,
        "a paragraph with text follows the h1 before any h2",
      ).not.toBeNull();
    });
  }
});
