import { TrackedCountry } from "@donationwatch/core/types/country";
import { COUNTRY_CONFIG } from "@donationwatch/core/utils/country-config";

/** The donation tables the APPF publishes for one financial year. */
export interface YearTableUrls {
  parties?: string;
  foundations?: string;
}

// The page that links the tables of each financial year. A table is replaced
// by a new file under a new path on every update, so the links are read from
// here.
export const SOURCE_PAGE_URL =
  COUNTRY_CONFIG[TrackedCountry.europeanunion].source.url;

const XLSX_LINK_REGEX = /<a\s[^>]*href="([^"]+\.xlsx)"[^>]*>([\s\S]*?)<\/a>/gi;
// The link text names the year and kind ("2026 PARTIES Donations"); the file
// names do not follow one pattern.
const LINK_TEXT_REGEX = /\b(20\d{2})\s+(PARTIES|FOUNDATIONS)\b/i;

/** Finds the table spreadsheets of each financial year in the HTML of the source page. */
export const extractTableUrls = (
  html: string,
  baseUrl: string = SOURCE_PAGE_URL,
): Map<string, YearTableUrls> => {
  const urls = new Map<string, YearTableUrls>();
  for (const [, href, content] of html.matchAll(XLSX_LINK_REGEX)) {
    const match = LINK_TEXT_REGEX.exec(content.replace(/<[^>]+>/g, " "));
    if (!match) continue;

    const year = match[1];
    const kind = match[2].toLowerCase() as keyof YearTableUrls;
    const tables = urls.get(year) ?? {};
    // the first link wins should a year ever list a table twice
    tables[kind] ??= new URL(href.replaceAll("&amp;", "&"), baseUrl).href;
    urls.set(year, tables);
  }
  return urls;
};

const TABLE_KINDS = ["parties", "foundations"] as const;

/**
 * The tables to download for a year: the ones the source page links, else the
 * pinned ones of a past year the page no longer lists. `urls` is empty when
 * the year has no tables yet; `pinnedKinds` names the tables that fell back to
 * a pinned URL, which may be out of date.
 */
export const resolveYearTableUrls = (
  discovered: Map<string, YearTableUrls>,
  year: string,
  pinned: YearTableUrls | undefined,
): { urls: YearTableUrls; pinnedKinds: Array<keyof YearTableUrls> } => {
  if (discovered.size === 0) {
    throw new Error(
      `No donation table links found on ${SOURCE_PAGE_URL}, the page layout may have changed`,
    );
  }
  const onPage = discovered.get(year);
  return {
    urls: { ...pinned, ...onPage },
    pinnedKinds: TABLE_KINDS.filter(
      (kind) => !onPage?.[kind] && pinned?.[kind],
    ),
  };
};
