import "server-only";
import type { TrackedCountry } from "@donationwatch/core/types/country";
import type { DonorId } from "@donationwatch/core/utils/entity-id";
import type { ConstLocale } from "@donationwatch/core/utils/locales";

import { resolveLegacyDonor } from "@donationwatch/data/queries/server-loaders";
import { notFound, permanentRedirect } from "next/navigation";

import {
  classifyDonorIdParam,
  donorPath,
  withQuery,
} from "@/utils/entity-routes";

/**
 * Returns the canonical `dnr_` id for a donor route, or ends the request:
 * 308 for legacy SHA-1 and non-canonical ids (keeping locale and query
 * string), 404 for anything else. The legacy table is only read for 40-hex ids.
 *
 * The static donor page passes no `searchParams` (reading them would make it
 * dynamic). The middleware already 308s or rewrites all non-canonical and
 * legacy ids (preserving any query string), so the page only hits those
 * branches as a fallback if middleware is bypassed.
 */
export const canonicalDonorIdOrRedirect = async (
  params: { locale: ConstLocale; country: TrackedCountry; donorId: string },
  searchParams: Record<string, string | string[] | undefined> = {},
): Promise<DonorId> => {
  const result = classifyDonorIdParam(params.country, params.donorId);

  switch (result.kind) {
    case "ok":
      return result.donorId;
    case "redirect":
      return permanentRedirect(
        withQuery(
          donorPath(params.locale, params.country, result.donorId),
          searchParams,
        ),
      );
    case "legacy": {
      const donorId = await resolveLegacyDonor(params.country, result.sha1);
      if (!donorId) return notFound();
      return permanentRedirect(
        withQuery(
          donorPath(params.locale, params.country, donorId),
          searchParams,
        ),
      );
    }
    case "notFound":
      return notFound();
  }
};
