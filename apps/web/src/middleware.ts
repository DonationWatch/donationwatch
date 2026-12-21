import type { ConstLocale } from "@donationwatch/core/utils/locales";
import type { NextRequest } from "next/server";

import { DEFAULT_COUNTRY } from "@donationwatch/core/utils/config";
import { COUNTRIES } from "@donationwatch/core/utils/countries";
import { LOCALES_SET } from "@donationwatch/core/utils/locales";
import { NextResponse } from "next/server";

import {
  NO_SHARED_CACHE_CONTROL,
  PERMANENT_REDIRECT_CACHE_CONTROL,
} from "./utils/cache-control";
import {
  DONATION_LOCALE_HEADER,
  entityRouteAction,
} from "./utils/entity-routes";
import { getLocale } from "./utils/middleware";

const PATHS_WITHOUT_COUNTRY = [
  "about",
  "imprint",
  "fun",
  "privacy",
  "other-countries",
  "enterprise",
  // country-free id routes (Wikidata formatter URLs); the id names the country
  "donor",
  "donation",
];

const countriesArray = [...COUNTRIES];

/** A 308 that depends only on the URL, so shared caches may store it. */
const cacheablePermanentRedirect = (url: URL) =>
  NextResponse.redirect(url, {
    status: 308,
    headers: { "Cache-Control": PERMANENT_REDIRECT_CACHE_CONTROL },
  });

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  const segments = pathname.split("/");
  // Extract the first path segment: e.g. "/de/germany/2024" -> "de"
  const firstSegment = segments[1] ?? "";
  const pathnameIsMissingLocale = !LOCALES_SET.has(firstSegment as ConstLocale);

  // Redirect if there is no locale
  if (pathnameIsMissingLocale) {
    const locale = getLocale(request);
    // if we open the url without path, pathname is / meaning it'll construct /de// without this check
    const url = pathname !== "/" ? `/${locale}${pathname}` : `/${locale}`;

    // e.g. incoming request is /products
    // The new URL is now /en-US/products
    // The target depends on `Accept-Language`, so
    // shared caches such as the Cloudflare Workers Cache must not store it.
    return NextResponse.redirect(
      new URL(`${url}${request.nextUrl.search}`, request.url),
      {
        headers: { "Cache-Control": NO_SHARED_CACHE_CONTROL },
      },
    );
  }

  const localeRoot = `/${firstSegment}`;
  const secondSegment = segments[2] ?? "";

  // `/{locale}/donation/{id}?format=json` -> machine-readable record
  if (
    segments.length === 4 &&
    secondSegment === "donation" &&
    request.nextUrl.searchParams.get("format") === "json"
  ) {
    const donationId = segments[3] ?? "";
    const url = new URL(`/api/v1/donation/${donationId}`, request.url);
    // The route handler sees the URL from before this rewrite, so a query
    // parameter added here would never reach it; a request header does.
    const headers = new Headers(request.headers);
    headers.set(DONATION_LOCALE_HEADER, firstSegment);
    return NextResponse.rewrite(url, { request: { headers } });
  }

  // Donor and donation pages are static and never read the query string, so
  // id redirects that keep it happen here.
  const entityAction = entityRouteAction(firstSegment as ConstLocale, pathname);
  if (entityAction) {
    const url = new URL(
      `${entityAction.path}${request.nextUrl.search}`,
      request.url,
    );
    return entityAction.kind === "redirect"
      ? cacheablePermanentRedirect(url)
      : NextResponse.rewrite(url);
  }

  const isAllowedWithoutCountry = PATHS_WITHOUT_COUNTRY.includes(secondSegment);

  // Allow locale root paths (e.g., /en, /de) to show the homepage
  const isLocaleRoot = pathname === localeRoot;

  if (!isAllowedWithoutCountry && !isLocaleRoot) {
    const pathnameIsMissingCountry = countriesArray.every(
      (country) => !pathname.startsWith(`${localeRoot}/${country}`),
    );

    if (pathnameIsMissingCountry) {
      const newUrl = `${localeRoot}/${DEFAULT_COUNTRY}${pathname.substring(
        localeRoot.length,
      )}`;

      // e.g. incoming request is /de/foo/bar/baz
      // The new URL is now /de/DEFAULT_COUNTRY/foo/bar/baz
      return cacheablePermanentRedirect(
        new URL(`${newUrl}${request.nextUrl.search}`, request.url),
      );
    }
  }

  return NextResponse.next({
    request: {
      headers: request.headers,
    },
  });
}

export const config = {
  matcher: [
    // skip api, next/static requests, and static asset extensions
    "/((?!api|_next|.well-known|schema|llms.txt|favicon.ico|sitemap-global.xml|sitemap.xml|sitemap_index.xml|robots.txt|b505b06a6ef745df9fb702d2c8ab9fee.txt|sitemap/[a-z]{2}\\.xml|.+\\.(?:png|ico|jpg|json|svg)$).*)",
  ],
};
