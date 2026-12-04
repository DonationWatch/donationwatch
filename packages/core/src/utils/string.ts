export const capitalize = (text: string): string => {
  return text[0].toUpperCase() + text.slice(1);
};

export const truncate = (str: string, num: number): string =>
  str.length <= num ? str : str.slice(0, num) + "…";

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
