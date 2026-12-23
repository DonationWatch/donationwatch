import fs from "fs/promises";
import path from "path";
import { describe, expect, test } from "vitest";

import { extractSpreadsheetUrl, resolveSpreadsheetUrl } from "./source-files";

describe("extractSpreadsheetUrl", () => {
  test("finds the spreadsheet download on a saved copy of a Rijksoverheid document page", async () => {
    // saved 2026-12-19 from https://www.rijksoverheid.nl/documenten/2026/01/21/overzicht-substantiele-giften-aan-politieke-partijen-2026
    const html = await fs.readFile(
      path.join(
        __dirname,
        "__fixtures__/overzicht-substantiele-giften-2026.html",
      ),
      "utf8",
    );

    expect(extractSpreadsheetUrl(html)).toBe(
      "https://www.rijksoverheid.nl/site/binaries/site-content/collections/documents/2026/01/21/overzicht-substantiele-giften-aan-politieke-partijen-2026/20261215-overzicht-substantiele-giften-politieke-partijen.ods",
    );
  });

  test("resolves a relative link against the document page", () => {
    expect(
      extractSpreadsheetUrl(
        '<a class="download-list__link" href="/site/binaries/x/1+Overzicht+giften+2023.ods" download="">Download</a>',
      ),
    ).toBe(
      "https://www.rijksoverheid.nl/site/binaries/x/1+Overzicht+giften+2023.ods",
    );
  });

  test("returns nothing when the page has no spreadsheet download", () => {
    expect(
      extractSpreadsheetUrl('<a href="/site/binaries/x/giften.pdf">PDF</a>'),
    ).toBeUndefined();
  });
});

describe("resolveSpreadsheetUrl", () => {
  const pageUrl =
    "https://www.rijksoverheid.nl/documenten/2026/01/21/overzicht-2026";
  const pinnedUrl =
    "https://www.rijksoverheid.nl/site/binaries/x/pinned-2026.ods";

  test("returns the link from the document page when available", async () => {
    const fakeFetch = (async () =>
      new Response(
        '<a href="/site/binaries/x/live-2026.ods">Download</a>',
      )) as typeof fetch;

    await expect(
      resolveSpreadsheetUrl(pageUrl, pinnedUrl, fakeFetch),
    ).resolves.toEqual({
      url: "https://www.rijksoverheid.nl/site/binaries/x/live-2026.ods",
      usedPin: false,
    });
  });

  test("falls back to the pinned URL when the document page returns 404", async () => {
    const fakeFetch = (async () =>
      new Response(null, {
        status: 404,
        statusText: "Not Found",
      })) as typeof fetch;

    await expect(
      resolveSpreadsheetUrl(pageUrl, pinnedUrl, fakeFetch),
    ).resolves.toEqual({
      url: pinnedUrl,
      usedPin: true,
    });
  });

  test("returns no URL when the document page returns 404 and no pin exists", async () => {
    const fakeFetch = (async () =>
      new Response(null, {
        status: 404,
        statusText: "Not Found",
      })) as typeof fetch;

    await expect(
      resolveSpreadsheetUrl(pageUrl, undefined, fakeFetch),
    ).resolves.toEqual({
      url: undefined,
      usedPin: false,
    });
  });

  test("returns no URL without fetching when neither page nor pin exists", async () => {
    let called = false;
    const fakeFetch = (async () => {
      called = true;
      return new Response();
    }) as typeof fetch;

    await expect(
      resolveSpreadsheetUrl(undefined, undefined, fakeFetch),
    ).resolves.toEqual({
      url: undefined,
      usedPin: false,
    });
    expect(called).toBe(false);
  });

  test("throws when the document page loads without a spreadsheet link", async () => {
    const fakeFetch = (async () =>
      new Response(
        '<a href="/site/binaries/x/giften.pdf">PDF</a>',
      )) as typeof fetch;

    await expect(
      resolveSpreadsheetUrl(pageUrl, pinnedUrl, fakeFetch),
    ).rejects.toThrow(/page layout may have changed/);
  });

  test("throws on non-404 HTTP errors", async () => {
    const fakeFetch = (async () =>
      new Response(null, {
        status: 503,
        statusText: "Service Unavailable",
      })) as typeof fetch;

    await expect(
      resolveSpreadsheetUrl(pageUrl, pinnedUrl, fakeFetch),
    ).rejects.toThrow(/503 Service Unavailable/);
  });
});
