import { describe, expect, test } from "vitest";

import { escapeHtml, matchesSearch, normalizeSearch, truncate } from "./string";

describe("normalizeSearch", () => {
  test("folds diacritics and case", () => {
    expect(normalizeSearch("ĀRSTS PŪCE")).toBe("arstspuce");
    expect(normalizeSearch("Čiekurs Šķērs")).toBe("ciekursskers");
    expect(normalizeSearch("Bündnis 90/Die Grünen")).toBe("bundnis90diegrunen");
    expect(normalizeSearch("Éléonore Côté")).toBe("eleonorecote");
  });

  test("folds non-decomposing Latin characters", () => {
    expect(normalizeSearch("Große Straße")).toBe("grossestrasse");
    expect(normalizeSearch("Øresund Ægir Œuvre")).toBe("oresundaegiroeuvre");
    expect(normalizeSearch("Łódź Đorđe")).toBe("lodzdorde");
  });

  test("preserves non-Latin scripts while stripping punctuation and whitespace", () => {
    expect(normalizeSearch("Тест Приклад")).toBe("тестприклад");
    expect(normalizeSearch("A. B. Example & Co.")).toBe("abexampleco");
    expect(normalizeSearch("   ")).toBe("");
  });
});

describe("matchesSearch", () => {
  test("matches Latvian diacritics with ASCII queries", () => {
    expect(matchesSearch("ĀRSTS PŪCE", normalizeSearch("PUCE"))).toBe(true);
    expect(matchesSearch("ĀRSTS PŪCE", normalizeSearch("arsts puce"))).toBe(
      true,
    );
    expect(matchesSearch("ĀRSTS PŪCE", normalizeSearch("Ārsts Pūce"))).toBe(
      true,
    );
  });

  test("handles empty queries and nullish targets", () => {
    expect(matchesSearch("ĀRSTS PŪCE", normalizeSearch(""))).toBe(true);
    expect(matchesSearch(null, normalizeSearch("   "))).toBe(true);
    expect(matchesSearch(null, normalizeSearch("puce"))).toBe(false);
    expect(matchesSearch(undefined, normalizeSearch("puce"))).toBe(false);
  });
});

describe("escapeHtml", () => {
  test("escapes the five HTML special characters", () => {
    expect(escapeHtml(`<a href="x">Tom & Jerry's</a>`)).toBe(
      "&lt;a href=&quot;x&quot;&gt;Tom &amp; Jerry&#39;s&lt;/a&gt;",
    );
  });

  test("escapes an existing entity again", () => {
    expect(escapeHtml("&amp;")).toBe("&amp;amp;");
  });
});

describe("truncate", () => {
  test("keeps text that fits", () => {
    expect(truncate("Short", 10)).toBe("Short");
    expect(truncate("Exact", 5)).toBe("Exact");
  });

  test("shortens to maxLen characters in total, ending in an ellipsis", () => {
    expect(truncate("LongPartyName", 8)).toBe("LongPar…");
    expect(truncate("LongPartyName", 8)).toHaveLength(8);
  });

  test("trims spaces before the ellipsis", () => {
    expect(truncate("Hello   world", 8)).toBe("Hello…");
  });

  test("cuts without an ellipsis when maxLen is 1 or less", () => {
    expect(truncate("Hello", 1)).toBe("H");
    expect(truncate("Hello", 0)).toBe("");
  });
});
