import type { NextRequest } from "next/server";

import { expect, test } from "vitest";

import { middleware } from "@/middleware";
import { getLocale } from "@/utils/middleware";

test("redirects with locale if missing", async () => {
  const tests: [
    lang: string,
    statusCode: number,
    path: string,
    expectedLocation: string | null,
  ][] = [
    ["de-DE", 307, "/", "https://example.com/de"],
    ["de-DE", 307, "/about", "https://example.com/de/about"],
    ["de-DE", 307, "/imprint", "https://example.com/de/imprint"],
    ["de-DE", 307, "/fun", "https://example.com/de/fun"],
    [
      "de-DE",
      307,
      "/germany/2024/donors",
      "https://example.com/de/germany/2024/donors",
    ],
    [
      "la-LA",
      307,
      "/germany/2024/donors",
      "https://example.com/en/germany/2024/donors",
    ],

    ["de-DE", 200, "/en/germany/2024/donors", null],
  ];

  for (const [lang, statusCode, path, expectedLocation] of tests) {
    const request = {
      url: new URL(`https://example.com${path}`),
      nextUrl: new URL(`https://example.com${path}`),
      headers: new Headers({ "accept-language": lang }),
    } as unknown as NextRequest;
    const response = await middleware(request);

    expect(response?.status).toEqual(statusCode);
    expect(response?.headers.get("location")).toEqual(expectedLocation);
  }
});

test("adds country if it's missing", async () => {
  const tests = [
    ["/de/about", 200, null],
    ["/de", 200, null],
    ["/en/2024/overview", 308, "https://example.com/en/germany/2024/overview"],
    // country-free id routes: the country comes from the id
    ["/en/donor/dnr_de_b653ekt4vp4ekqzq", 200, null],
    ["/en/donation/txn_de_b4w3ytejee3y14pc", 200, null],
    // only whole segments match: `donors` still gets the default country
    ["/en/donors", 308, "https://example.com/en/germany/donors"],
  ] as [path: string, status: number, expected: string | null][];

  for (const [path, status, expected] of tests) {
    const request = {
      url: new URL(`https://example.com${path}`),
      nextUrl: new URL(`https://example.com${path}`),
      headers: new Headers(),
    } as unknown as NextRequest;
    const response = await middleware(request);

    expect(response?.status).toEqual(status);
    expect(response?.headers.get("location")).toEqual(expected);
  }
});

test("getLocale", () => {
  const tests: [lang: string | undefined, expected: string][] = [
    ["de", "de"],
    ["de-DE", "de"],
    ["nl-NL", "nl"],
    ["cs-CZ", "cs"],
    ["lv-LV", "lv"],
    ["et-EE", "et"],

    [undefined, "en"],
    ["", "en"],
    ["en-US,en;q=0.9", "en"],
    ["ja-JP", "en"],
  ];

  for (const [lang, expected] of tests) {
    const request = {
      headers: new Headers(lang ? { "accept-language": lang } : {}),
    } as unknown as NextRequest;
    expect(getLocale(request)).toEqual(expected);
  }
});

test("serves donation pages as JSON with ?format=json", async () => {
  const path = "/de/donation/txn_de_b4w3ytejee3y14pc?format=json";
  const request = {
    url: new URL(`https://example.com${path}`),
    nextUrl: new URL(`https://example.com${path}`),
    headers: new Headers(),
  } as unknown as NextRequest;
  const response = await middleware(request);

  expect(response.headers.get("x-middleware-rewrite")).toBe(
    "https://example.com/api/v1/donation/txn_de_b4w3ytejee3y14pc?locale=de",
  );
});
