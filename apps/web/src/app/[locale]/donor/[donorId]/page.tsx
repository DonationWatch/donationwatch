import { isValidLocale } from "@donationwatch/core/utils/validate";
import { notFound, permanentRedirect } from "next/navigation";

import { donorPath, parseDonorIdParam, withQuery } from "@/utils/entity-routes";

/**
 * Country-free donor URL (`/{locale}/donor/dnr_de_…`), e.g. a Wikidata
 * formatter URL: the id names the country, so 308 to the full donor page.
 *
 * The middleware already sends this 308 with a shared-cache header, so this
 * page only runs as a fallback if the middleware is bypassed.
 */
export default async function CountryFreeDonorPage(
  props: PageProps<"/[locale]/donor/[donorId]">,
) {
  const params = await props.params;
  if (!isValidLocale(params.locale)) return notFound();

  const parsed = parseDonorIdParam(params.donorId);
  if (!parsed) return notFound();

  permanentRedirect(
    withQuery(
      donorPath(params.locale, parsed.country, parsed.canonical),
      await props.searchParams,
    ),
  );
}
