import type { Page } from "@playwright/test";

import type { SectionTexts } from "./compare-section-texts.ts";

/** The page sections whose text follows the filters. */
export const SECTION_SELECTOR = "section[aria-labelledby^=sec-]";

/**
 * Reads the paragraphs and list rows of each page section. Items that hold a
 * nested paragraph or row are left out, so no text is counted twice.
 */
export const readSectionTexts = (page: Page): Promise<SectionTexts[]> =>
  page.$$eval(SECTION_SELECTOR, (sections) =>
    sections.map((section) => ({
      id: section.getAttribute("aria-labelledby") ?? "",
      items: [...section.querySelectorAll("p, li")]
        .filter((item) => !item.querySelector("p, li"))
        .map((item) => item.textContent ?? ""),
    })),
  );

/**
 * Waits until no section shows a loading spinner (`role="status"`), so the
 * charts and lists that wait for the donations have rendered. Offscreen
 * charts (`data-chart-deferred`) mount only once scrolled near, so their
 * placeholders are skipped.
 */
export const waitForSectionsLoaded = (page: Page, timeout: number) =>
  page.waitForFunction(
    (selector) => document.querySelector(selector) === null,
    `${SECTION_SELECTOR} [role="status"]:not([data-chart-deferred] *)`,
    { timeout },
  );
