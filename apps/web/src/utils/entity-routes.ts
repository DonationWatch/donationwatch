import type { TrackedCountry } from "@donationwatch/core/types/country";
import type { ReceiverId } from "@donationwatch/core/types/donation";
import type { DonationId, DonorId } from "@donationwatch/core/utils/entity-id";
import type { ConstLocale } from "@donationwatch/core/utils/locales";

import { isLegacyDonorId, parseId } from "@donationwatch/core/utils/entity-id";

export type DonorIdParam =
  | { kind: "ok"; donorId: DonorId }
  | { kind: "redirect"; donorId: DonorId }
  | { kind: "legacy"; sha1: string }
  | { kind: "notFound" };

/**
 * Decide what a donor page does with its `[donorId]` route param:
 * render (canonical `dnr_` id), 308 to the canonical spelling, resolve a
 * legacy SHA-1 id, or 404 (unknown, other kind, or another country's id).
 */
export const classifyDonorIdParam = (
  country: TrackedCountry,
  param: string,
): DonorIdParam => {
  const raw = decodeURIComponent(param);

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

export const methodologyIdentifiersPath = (
  locale: ConstLocale,
  country: TrackedCountry,
): string =>
  `/${locale}/${country}/methodology#${METHODOLOGY_IDENTIFIERS_SECTION_ID}`;
