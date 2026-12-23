const SITE_URL = "https://www.rijksoverheid.nl";

const SPREADSHEET_LINK_REGEX = /<a\s[^>]*href="([^"]+\.ods)"/i;

/** Finds the spreadsheet download in the HTML of a Rijksoverheid document page. */
export const extractSpreadsheetUrl = (
  html: string,
  baseUrl: string = SITE_URL,
): string | undefined => {
  const href = SPREADSHEET_LINK_REGEX.exec(html)?.[1];
  return href && new URL(href.replaceAll("&amp;", "&"), baseUrl).href;
};

/**
 * Resolves the spreadsheet URL for a year from its document page, falling back
 * to `pinnedUrl` when the document page is gone (404) or not configured.
 * Throws when the page loads without a matching `.ods` link or fails with a
 * non-404 status.
 */
export const resolveSpreadsheetUrl = async (
  pageUrl: string | undefined,
  pinnedUrl: string | undefined,
  fetchFn: typeof fetch = fetch,
): Promise<{ url?: string; usedPin: boolean }> => {
  if (!pageUrl) {
    return { url: pinnedUrl, usedPin: Boolean(pinnedUrl) };
  }

  const res = await fetchFn(pageUrl);
  if (res.status === 404) {
    return { url: pinnedUrl, usedPin: Boolean(pinnedUrl) };
  }
  if (!res.ok) {
    throw new Error(
      `Failed to fetch ${pageUrl}: ${res.status} ${res.statusText}`,
    );
  }

  const url = extractSpreadsheetUrl(await res.text(), pageUrl);
  if (!url) {
    throw new Error(
      `No spreadsheet link found on ${pageUrl}, the page layout may have changed`,
    );
  }
  return { url, usedPin: false };
};
