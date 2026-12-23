import { TrackedCountry } from "@donationwatch/core/types/country";
import { expect } from "@playwright/test";

import { compareSectionTexts } from "../scripts/compare-section-texts";
import {
  SECTION_SELECTOR,
  readSectionTexts,
  waitForSectionsLoaded,
} from "../scripts/read-section-texts";
import { test } from "./util/fixture";

/**
 * Page text that follows the filters renders on the server and stays the same
 * after hydration (CONTRIBUTING.md, "Text That Follows the Filters"). Rows
 * added after the donations load are fine; changed or late sections are not.
 * `pnpm ssr:check <path> --hydration` runs the same check against any server.
 */

const GERMANY = TrackedCountry.germany;
const UNITED_STATES = TrackedCountry.unitedstates;

const PAGES: {
  path: string;
  // Sections the page must render, so the check cannot pass on an empty page
  sections?: string[];
  // Why the page does not pass yet; the test is skipped until it is fixed
  knownGap?: string;
}[] = [
  { path: `/${GERMANY}/2023/donors` },
  // A legislative period has its own stored stats
  { path: `/${GERMANY}/2018-2021/donors` },
  { path: `/${GERMANY}/2023/overview` },
  // An election year compares donation shares with vote shares
  {
    path: `/${GERMANY}/2021/overview`,
    sections: ["sec-election-results"],
  },
  { path: `/${GERMANY}/2023/origin/overview` },
  {
    path: `/${GERMANY}/party/CSU/donors`,
    sections: [
      "sec-party-election-cycles",
      "sec-party-donor-concentration",
      "sec-party-donor-churn",
    ],
  },
  { path: `/${GERMANY}/party/CSU/timeline` },
  {
    path: `/${GERMANY}/party/CSU/origin/overview`,
    knownGap:
      "no stored party origin stats: sec-other-country renders after loading",
  },
  // Only US donations come through committees
  {
    path: `/${UNITED_STATES}/party/GOP/donors`,
    sections: ["sec-party-via-committees"],
  },
];

test.describe("Section text before and after hydration", () => {
  for (const { path, sections = [], knownGap } of PAGES) {
    test(path, async ({ browser, page, baseURL }) => {
      test.fixme(knownGap !== undefined, knownGap);
      const url = `${baseURL ?? ""}${path}`;

      const serverContext = await browser.newContext({
        javaScriptEnabled: false,
      });
      let server: Awaited<ReturnType<typeof readSectionTexts>>;
      try {
        const serverPage = await serverContext.newPage();
        const response = await serverPage.goto(url);
        expect(response?.status()).toBe(200);
        server = await readSectionTexts(serverPage);
      } finally {
        await serverContext.close();
      }

      await page.goto(url);
      // The route's loading state has no sections, so waitForSectionsLoaded would pass too early
      await page
        .locator(SECTION_SELECTOR)
        .first()
        .waitFor({ state: "attached", timeout: 30_000 });
      // Compare the text after the donations have loaded, not the stored stats
      await waitForSectionsLoaded(page, 30_000);
      const hydrated = await readSectionTexts(page);

      const results = compareSectionTexts(server, hydrated);
      expect(
        results.length,
        "the page renders at least one section",
      ).toBeGreaterThan(0);
      expect(
        results.map(({ id }) => id),
        "the page renders the expected sections",
      ).toEqual(expect.arrayContaining(sections));
      expect(
        results.filter(({ status }) => status !== "same"),
        "server text stays after hydration and no section appears late",
      ).toEqual([]);
    });
  }
});
