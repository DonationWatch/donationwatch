import { describe, expect, test } from "vitest";

import { matchesSearch, normalizeSearch } from "./string";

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
