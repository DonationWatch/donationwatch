import { isLegacyDonorId } from "@donationwatch/core/utils/entity-id";
import {
  isValidCountry,
  isValidLocale,
} from "@donationwatch/core/utils/validate";
import { resolveLegacyDonor } from "@donationwatch/data/queries/server-loaders";

import {
  NO_SHARED_CACHE_CONTROL,
  PERMANENT_REDIRECT_CACHE_CONTROL,
} from "@/utils/cache-control";
import { donorPath } from "@/utils/entity-routes";

const notFoundResponse = () =>
  new Response("Not Found", {
    status: 404,
    headers: {
      "Cache-Control": NO_SHARED_CACHE_CONTROL,
      "X-Robots-Tag": "noindex",
    },
  });

/**
 * Internal target of the middleware rewrite for legacy SHA-1 donor URLs
 * (`/{locale}/{country}/donor/<40-hex>`). Reads the legacy table and 308s to
 * the `dnr_` page with the query string kept.
 *
 * A Route Handler, not a page: a page redirect is always sent as
 * `private, no-store`, but the target of a legacy id never changes, so the
 * Cloudflare Workers Cache can answer repeat requests without the Worker.
 */
export async function GET(
  request: Request,
  {
    params,
  }: { params: Promise<{ locale: string; country: string; sha1: string }> },
) {
  const { locale, country, sha1 } = await params;
  if (
    !isValidLocale(locale) ||
    !isValidCountry(country) ||
    !isLegacyDonorId(sha1)
  ) {
    return notFoundResponse();
  }

  const donorId = await resolveLegacyDonor(country, sha1.toLowerCase());
  if (!donorId) return notFoundResponse();

  // Next forwards the router's `_rsc` cache key on middleware rewrites; it
  // is not part of the visitor's URL
  const query = new URL(request.url).searchParams;
  query.delete("_rsc");
  const search = query.size > 0 ? `?${query}` : "";

  return new Response(null, {
    status: 308,
    headers: {
      Location: `${donorPath(locale, country, donorId)}${search}`,
      "Cache-Control": PERMANENT_REDIRECT_CACHE_CONTROL,
      "X-Robots-Tag": "noindex",
    },
  });
}
