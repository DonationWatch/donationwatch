export const capitalize = (text: string): string => {
  return text[0].toUpperCase() + text.slice(1);
};

/**
 * Shortens `text` to at most `maxLen` characters in total, ending in "…".
 * Trims spaces before the ellipsis.
 */
export const truncate = (text: string, maxLen: number): string => {
  if (text.length <= maxLen) return text;
  if (maxLen <= 1) return text.slice(0, Math.max(0, maxLen));
  return `${text.slice(0, maxLen - 1).trimEnd()}…`;
};

const SEARCH_CHAR_MAP: Record<string, string> = {
  ß: "ss",
  ø: "o",
  æ: "ae",
  œ: "oe",
  ł: "l",
  đ: "d",
  ð: "d",
  þ: "th",
};

/**
 * Normalizes text for accent-, case-, and punctuation-insensitive substring search.
 */
export const normalizeSearch = (text: string): string =>
  text
    .normalize("NFD")
    .replace(/\p{M}+/gu, "")
    .toLowerCase()
    .replace(/[ßøæœłđðþ]/g, (char) => SEARCH_CHAR_MAP[char] ?? char)
    .replace(/[^\p{L}\p{N}]+/gu, "");

/**
 * Checks whether `text` matches an already-normalized search query (`normalizeSearch(query)`).
 */
export const matchesSearch = (
  text: string | null | undefined,
  normalizedQuery: string,
): boolean => {
  if (!normalizedQuery) return true;
  if (!text) return false;
  return normalizeSearch(text).includes(normalizedQuery);
};

/** Escapes text for use in HTML content and quoted attribute values. */
export const escapeHtml = (value: string): string =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
