import type { Metadata } from "next";

import {
  isValidCountry,
  isValidLocale,
} from "@donationwatch/core/utils/validate";
import { setRequestLocale } from "next-intl/server";
import { notFound, permanentRedirect } from "next/navigation";

import { donorPath, withQuery } from "@/utils/entity-routes";

import { canonicalDonorIdOrRedirect } from "../../donor/[donorId]/resolve-donor-id";

export const metadata: Metadata = { robots: { index: false } };

/**
 * Internal target of the middleware rewrite for legacy SHA-1 donor URLs
 * (`/{locale}/{country}/donor/<40-hex>`). The donor page is static and
 * cannot read the query string, so this dynamic route resolves the legacy
 * table and 308s to the `dnr_` page with the query string kept.
 */
export default async function LegacyDonorRedirectPage(
  props: PageProps<"/[locale]/[country]/donor-legacy/[sha1]">,
) {
  const params = await props.params;
  if (!isValidLocale(params.locale)) return notFound();
  if (!isValidCountry(params.country)) return notFound();
  setRequestLocale(params.locale);

  const searchParams = await props.searchParams;
  const donorId = await canonicalDonorIdOrRedirect(
    { locale: params.locale, country: params.country, donorId: params.sha1 },
    searchParams,
  );

  // only reached when the param is already a canonical `dnr_` id
  return permanentRedirect(
    withQuery(donorPath(params.locale, params.country, donorId), searchParams),
  );
}
