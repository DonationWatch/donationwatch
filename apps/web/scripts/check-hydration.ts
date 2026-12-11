import { chromium } from "@playwright/test";

import { compareSectionTexts } from "./compare-section-texts.ts";
import {
  readSectionTexts,
  waitForSectionsLoaded,
} from "./read-section-texts.ts";

// A dev server compiles the route on the first request
const LOAD_TIMEOUT_MS = 180_000;
// Time for the last renders after the donations have loaded
const SETTLE_MS = 1_000;

/** Prints the comparison of each section; returns the exit code. */
export async function checkHydration(url: URL): Promise<number> {
  const browser = await chromium.launch();
  try {
    const read = async (javaScriptEnabled: boolean) => {
      const context = await browser.newContext({ javaScriptEnabled });
      const page = await context.newPage();
      const response = await page.goto(url.href, {
        waitUntil: javaScriptEnabled ? "networkidle" : "load",
        timeout: LOAD_TIMEOUT_MS,
      });
      if (javaScriptEnabled) {
        await waitForSectionsLoaded(page, LOAD_TIMEOUT_MS);
        await page.waitForTimeout(SETTLE_MS);
      }
      const sections = await readSectionTexts(page);
      await context.close();
      return { status: response?.status() ?? 0, sections };
    };

    const server = await read(false);
    const hydrated = await read(true);
    console.log(`url          ${url.href}`);
    console.log(`status       ${server.status}`);

    const results = compareSectionTexts(server.sections, hydrated.sections);
    for (const result of results) {
      const label = `${result.status.toUpperCase().padEnd(14)}${result.id}`;
      if (result.status === "same") {
        console.log(
          result.addedItems > 0
            ? `${label.padEnd(52)}(+${result.addedItems} after load)`
            : label,
        );
      } else if (result.status === "changed") {
        console.log(label);
        console.log(`  server:   ${result.server}`);
        console.log(`  hydrated: ${result.hydrated ?? "(nothing)"}`);
      } else {
        console.log(label);
      }
    }

    const failed = results.filter(({ status }) => status !== "same").length;
    if (server.status !== 200 || results.length === 0 || failed > 0) {
      console.error(
        `\nFAIL: ${[
          server.status !== 200 && `status ${server.status}`,
          results.length === 0 && "no sections",
          failed > 0 && `${failed} of ${results.length} sections differ`,
        ]
          .filter(Boolean)
          .join(", ")}`,
      );
      return 1;
    }
    return 0;
  } finally {
    await browser.close();
  }
}
