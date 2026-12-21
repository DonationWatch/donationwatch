import type { NextRequest } from "next/server";

import { expect, test } from "vitest";

import { middleware } from "@/middleware";
import { DONATION_LOCALE_HEADER } from "@/utils/entity-routes";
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
    [
      "de-DE",
      307,
      "/germany/donor/3b2c6e3b3c3e1f7a0d7c8b6a5f4e3d2c1b0a9f8e?ref=test",
      "https://example.com/de/germany/donor/3b2c6e3b3c3e1f7a0d7c8b6a5f4e3d2c1b0a9f8e?ref=test",
    ],

    ["de-DE", 200, "/en/germany/2024/donors", null],
  ];

  for (const [lang, statusCode, path, expectedLocation] of tests) {
    const request = {
      url: new URL(`https://example.com${path}`),
      nextUrl: new URL(`https://example.com${path}`),
      headers: new Headers({
        "accept-language": lang,
        cookie: "session=secret",
      }),
    } as unknown as NextRequest;
    const response = await middleware(request);

    expect(response?.status).toEqual(statusCode);
    expect(response?.headers.get("location")).toEqual(expectedLocation);
    if (statusCode === 307) {
      expect(response?.headers.get("cache-control")).toBe("private, no-store");
      expect(response?.headers.get("cookie")).toBeNull();
      expect(response?.headers.get("accept-language")).toBeNull();
    }
  }
});

test("adds country if it's missing", async () => {
  const tests = [
    ["/de/about", 200, null],
    ["/de", 200, null],
    ["/en/2024/overview", 308, "https://example.com/en/germany/2024/overview"],
    [
      "/en/2024/overview?party=CDU",
      308,
      "https://example.com/en/germany/2024/overview?party=CDU",
    ],
    // country-free id routes: the country comes from the id
    [
      "/en/donor/dnr_de_b653ekt4vp4ekqzq?ref=test",
      308,
      "https://example.com/en/germany/donor/dnr_de_b653ekt4vp4ekqzq?ref=test",
    ],
    ["/en/donation/txn_de_b4w3ytejee3y14pc", 200, null],
    // only whole segments match: `donors` still gets the default country
    ["/en/donors", 308, "https://example.com/en/germany/donors"],
  ] as [path: string, status: number, expected: string | null][];

  for (const [path, status, expected] of tests) {
    const request = {
      url: new URL(`https://example.com${path}`),
      nextUrl: new URL(`https://example.com${path}`),
      headers: new Headers({
        cookie: "session=secret",
        "cache-control": "public, s-maxage=3600",
      }),
    } as unknown as NextRequest;
    const response = await middleware(request);

    expect(response?.status).toEqual(status);
    expect(response?.headers.get("location")).toEqual(expected);
    if (status === 308) {
      expect(response?.headers.get("cookie")).toBeNull();
      // deterministic: the edge cache may keep it, not the request's own header
      expect(response?.headers.get("cache-control")).toBe(
        "public, max-age=86400, s-maxage=31536000",
      );
    }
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
    "https://example.com/api/v1/donation/txn_de_b4w3ytejee3y14pc",
  );
  // the locale travels as a request header: the route handler never sees
  // the query string of a rewrite
  expect(
    response.headers.get(`x-middleware-request-${DONATION_LOCALE_HEADER}`),
  ).toBe("de");
});

test("redirects non-canonical entity ids and rewrites legacy sha1 donors, preserving query strings", async () => {
  const sha1 = "3b2c6e3b3c3e1f7a0d7c8b6a5f4e3d2c1b0a9f8e";

  const nonCanonicalDonorReq = {
    url: new URL(
      "https://example.com/de/germany/donor/DNR-DE-B653-EKT4-VP4E-KQZQ?ref=test",
    ),
    nextUrl: new URL(
      "https://example.com/de/germany/donor/DNR-DE-B653-EKT4-VP4E-KQZQ?ref=test",
    ),
    headers: new Headers({ cookie: "session=secret" }),
  } as unknown as NextRequest;
  const donorRes = await middleware(nonCanonicalDonorReq);
  expect(donorRes.status).toBe(308);
  expect(donorRes.headers.get("location")).toBe(
    "https://example.com/de/germany/donor/dnr_de_b653ekt4vp4ekqzq?ref=test",
  );
  expect(donorRes.headers.get("cookie")).toBeNull();
  expect(donorRes.headers.get("cache-control")).toBe(
    "public, max-age=86400, s-maxage=31536000",
  );

  const nonCanonicalDonationReq = {
    url: new URL(
      "https://example.com/en/donation/TXN_DE_B4W3YTEJEE3Y14PC?ref=test",
    ),
    nextUrl: new URL(
      "https://example.com/en/donation/TXN_DE_B4W3YTEJEE3Y14PC?ref=test",
    ),
    headers: new Headers(),
  } as unknown as NextRequest;
  const donationRes = await middleware(nonCanonicalDonationReq);
  expect(donationRes.status).toBe(308);
  expect(donationRes.headers.get("location")).toBe(
    "https://example.com/en/donation/txn_de_b4w3ytejee3y14pc?ref=test",
  );
  expect(donationRes.headers.get("cache-control")).toBe(
    "public, max-age=86400, s-maxage=31536000",
  );

  const legacyDonorReq = {
    url: new URL(
      `https://example.com/en/germany/donor/${sha1.toUpperCase()}?ref=test`,
    ),
    nextUrl: new URL(
      `https://example.com/en/germany/donor/${sha1.toUpperCase()}?ref=test`,
    ),
    headers: new Headers(),
  } as unknown as NextRequest;
  const legacyRes = await middleware(legacyDonorReq);
  expect(legacyRes.status).toBe(200);
  expect(legacyRes.headers.get("x-middleware-rewrite")).toBe(
    `https://example.com/en/germany/donor-legacy/${sha1}?ref=test`,
  );
});
