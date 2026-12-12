import { parseId } from "@donationwatch/core/utils/entity-id";
import { isValidLocale } from "@donationwatch/core/utils/validate";
import { notFound, permanentRedirect } from "next/navigation";

import { donorPath, safeDecode, withQuery } from "@/utils/entity-routes";

/**
 * Country-free donor URL (`/{locale}/donor/dnr_de_…`), e.g. a Wikidata
 * formatter URL: the id names the country, so 308 to the full donor page.
 */
export default async function CountryFreeDonorPage(
  props: PageProps<"/[locale]/donor/[donorId]">,
) {
  const params = await props.params;
  if (!isValidLocale(params.locale)) return notFound();

  const raw = safeDecode(params.donorId);
  const parsed = raw === undefined ? null : parseId(raw, "dnr");
  if (!parsed) return notFound();

  permanentRedirect(
    withQuery(
      donorPath(params.locale, parsed.country, parsed.canonical),
      await props.searchParams,
    ),
  );
}
