import type { TrackedCountry } from "@donationwatch/core/types/country";
import type { ReceiverId } from "@donationwatch/core/types/donation";
import type { DonationId, DonorId } from "@donationwatch/core/utils/entity-id";
import type { ConstLocale } from "@donationwatch/core/utils/locales";

import { isLegacyDonorId, parseId } from "@donationwatch/core/utils/entity-id";
import { isValidCountry } from "@donationwatch/core/utils/validate";

export type DonorIdParam =
  | { kind: "ok"; donorId: DonorId }
  | { kind: "redirect"; donorId: DonorId }
  | { kind: "legacy"; sha1: string }
  | { kind: "notFound" };

/** Request header the middleware uses to tell the donation JSON route its locale. */
export const DONATION_LOCALE_HEADER = "x-donation-locale";

export const safeDecode = (segment: string): string | undefined => {
  try {
    return decodeURIComponent(segment);
  } catch {
    return undefined;
  }
};

/** Parse a URL-encoded `dnr_` route param; `null` if it is not a valid id. */
export const parseDonorIdParam = (param: string) => {
  const raw = safeDecode(param);
  return raw === undefined ? null : parseId(raw, "dnr");
};

/**
 * Decide what a donor page does with its `[donorId]` route param:
 * render (canonical `dnr_` id), 308 to the canonical spelling, resolve a
 * legacy SHA-1 id, or 404 (unknown, other kind, or another country's id).
 */
export const classifyDonorIdParam = (
  country: TrackedCountry,
  param: string,
): DonorIdParam => {
  const raw = safeDecode(param);
  if (raw === undefined) {
    return { kind: "notFound" };
  }

  if (isLegacyDonorId(raw)) {
    return { kind: "legacy", sha1: raw.toLowerCase() };
  }

  const parsed = parseId(raw, "dnr");
  if (!parsed || parsed.country !== country) {
    return { kind: "notFound" };
  }

  return parsed.canonical === raw
    ? { kind: "ok", donorId: parsed.canonical }
    : { kind: "redirect", donorId: parsed.canonical };
};

export const donorPath = (
  locale: ConstLocale,
  country: TrackedCountry,
  donorId: DonorId,
): string => `/${locale}/${country}/donor/${donorId}`;

/** Internal Route Handler that resolves a legacy SHA-1 donor id (see middleware). */
export const legacyDonorPath = (
  locale: ConstLocale,
  country: TrackedCountry,
  sha1: string,
): string => `/${locale}/${country}/donor-legacy/${sha1}`;

export type EntityRouteAction =
  | { kind: "redirect"; path: string }
  | { kind: "rewrite"; path: string };

/**
 * What the middleware does with a donor or donation URL before a page
 * renders. The pages are static (edge cached) and cannot read the query
 * string, so the middleware handles the URLs that must keep it:
 *
 * - non-canonical `dnr_`/`txn_` spelling: 308 to the canonical path
 * - country-free donor URL (`/{locale}/donor/dnr_…`): 308 to the donor page
 *   of the country the id names
 * - legacy SHA-1 donor id: rewrite to the `donor-legacy` Route Handler, which
 *   reads the legacy table and 308s with the query string
 *
 * Returns `undefined` for every other path. The caller adds the query string.
 */
export const entityRouteAction = (
  locale: ConstLocale,
  pathname: string,
): EntityRouteAction | undefined => {
  const segments = pathname.split("/");
  // ["", locale, "donation", id]
  if (segments.length === 4 && segments[2] === "donation") {
    const raw = safeDecode(segments[3]);
    const parsed = raw === undefined ? null : parseId(raw, "txn");
    if (!parsed || parsed.canonical === raw) return undefined;
    return { kind: "redirect", path: donationPath(locale, parsed.canonical) };
  }

  // ["", locale, "donor", id]: the id names the country
  if (segments.length === 4 && segments[2] === "donor") {
    const parsed = parseDonorIdParam(segments[3]);
    if (!parsed) return undefined;
    return {
      kind: "redirect",
      path: donorPath(locale, parsed.country, parsed.canonical),
    };
  }

  // ["", locale, country, "donor", id]
  if (
    segments.length === 5 &&
    segments[3] === "donor" &&
    isValidCountry(segments[2])
  ) {
    const country = segments[2];
    const result = classifyDonorIdParam(country, segments[4]);
    if (result.kind === "redirect") {
      return {
        kind: "redirect",
        path: donorPath(locale, country, result.donorId),
      };
    }
    if (result.kind === "legacy") {
      return {
        kind: "rewrite",
        path: legacyDonorPath(locale, country, result.sha1),
      };
    }
  }

  return undefined;
};

export const donationPath = (
  locale: ConstLocale,
  donationId: DonationId,
): string => `/${locale}/donation/${donationId}`;

/** A party page; without `subPage` the party layout picks its default tab. */
export const partyPath = (
  locale: ConstLocale,
  country: TrackedCountry,
  partyId: ReceiverId,
  subPage?: "donors" | "changes" | "timeline" | "origin/overview",
): string =>
  `/${locale}/${country}/party/${partyId}${subPage ? `/${subPage}` : ""}`;

/** Append Next.js `searchParams` to a path, keeping repeated keys. */
export const withQuery = (
  path: string,
  searchParams: Record<string, string | string[] | undefined>,
): string => {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(searchParams)) {
    if (value === undefined) continue;
    for (const item of Array.isArray(value) ? value : [value]) {
      query.append(key, item);
    }
  }
  const search = query.toString();
  return search ? `${path}?${search}` : path;
};

export const METHODOLOGY_IDENTIFIERS_SECTION_ID = "sec-identifiers";
export const METHODOLOGY_LICENSE_SECTION_ID = "sec-license";

export const methodologyIdentifiersPath = (
  locale: ConstLocale,
  country: TrackedCountry,
): string =>
  `/${locale}/${country}/methodology#${METHODOLOGY_IDENTIFIERS_SECTION_ID}`;

export const methodologyLicensePath = (
  locale: ConstLocale,
  country: TrackedCountry,
): string =>
  `/${locale}/${country}/methodology#${METHODOLOGY_LICENSE_SECTION_ID}`;
