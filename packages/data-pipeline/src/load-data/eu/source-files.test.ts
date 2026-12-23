import fs from "fs/promises";
import path from "path";
import { describe, expect, test } from "vitest";

import { extractTableUrls, resolveYearTableUrls } from "./source-files";

const CMS = "https://www.appf.europa.eu/telastatic/cmsdata";

describe("extractTableUrls", () => {
  test("finds the parties and foundations table of each financial year on a saved copy of the APPF page", async () => {
    // saved 2026-12-19 from https://www.appf.europa.eu/en/donations-and-contributions
    const html = await fs.readFile(
      path.join(__dirname, "__fixtures__/donations-and-contributions.html"),
      "utf8",
    );

    const urls = extractTableUrls(html);

    expect([...urls.keys()]).toEqual([
      "2026",
      "2025",
      "2024",
      "2023",
      "2022",
      "2021",
      "2020",
    ]);
    expect(urls.get("2026")).toEqual({
      parties: `${CMS}/311350/2026_PARTIES_Donations-table_2026-10-19.xlsx`,
      foundations: `${CMS}/314320/2026_FOUNDATIONS_Donations_table_2026-12-16.xlsx`,
    });
    // the file name of 2022 has neither the year first nor the upper-case kind
    expect(urls.get("2022")).toEqual({
      parties: `${CMS}/297603/European%20Political%20Parties%20Contributions%20and%20Donations%202022_Redacted.xlsx`,
      foundations: `${CMS}/297602/European%20Political%20Foundations%20Contributions%20and%20Donations%202022_Redacted.xlsx`,
    });
  });

  test("keeps a year that has only one of the two tables so far", () => {
    const html = `<li><a href="/telastatic/cmsdata/1/2027_PARTIES.xlsx" target="_blank">
      <span class="t-x"> 2027 PARTIES Donations <span>(XLS - 1 KB)</span></span></a></li>`;

    expect([...extractTableUrls(html)]).toEqual([
      ["2027", { parties: `${CMS}/1/2027_PARTIES.xlsx` }],
    ]);
  });

  test("ignores the PDF copies and unrelated spreadsheets", () => {
    const html = `
      <a href="/telastatic/cmsdata/1/2026_PARTIES.pdf"><span>2026 PARTIES Donations</span></a>
      <a href="/telastatic/cmsdata/2/budget.xlsx"><span>Budget 2026</span></a>`;

    expect(extractTableUrls(html).size).toBe(0);
  });
});

describe("resolveYearTableUrls", () => {
  const discovered = new Map([
    ["2026", { parties: "page/2026-parties.xlsx" }],
    ["2025", { parties: "page/2025-parties.xlsx" }],
  ]);

  test("prefers the tables on the page and reports the ones it took from the pins", () => {
    expect(
      resolveYearTableUrls(discovered, "2026", {
        parties: "pinned/2026-parties.xlsx",
        foundations: "pinned/2026-foundations.xlsx",
      }),
    ).toEqual({
      urls: {
        parties: "page/2026-parties.xlsx",
        foundations: "pinned/2026-foundations.xlsx",
      },
      pinnedKinds: ["foundations"],
    });
  });

  test("falls back to the pinned tables of a year the page no longer lists", () => {
    const pinned = { parties: "pinned/2021-parties.xlsx" };

    expect(resolveYearTableUrls(discovered, "2021", pinned)).toEqual({
      urls: pinned,
      pinnedKinds: ["parties"],
    });
  });

  test("has no tables for a year that is neither on the page nor pinned", () => {
    expect(resolveYearTableUrls(discovered, "2027", undefined)).toEqual({
      urls: {},
      pinnedKinds: [],
    });
  });

  test("throws when the page has no table links at all", () => {
    expect(() =>
      resolveYearTableUrls(new Map(), "2021", {
        parties: "pinned/2021-parties.xlsx",
      }),
    ).toThrow(/page layout may have changed/);
  });
});
