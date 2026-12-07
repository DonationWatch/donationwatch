import type { ReceiverId } from "@donationwatch/core/types/donation";

import {
  isValidCountry,
  isValidLocale,
} from "@donationwatch/core/utils/validate";
import { notFound, redirect } from "next/navigation";

import { partyPath } from "@/utils/entity-routes";

export default async function OriginPage(
  props: PageProps<"/[locale]/[country]/party/[partyId]/origin">,
) {
  const params = await props.params;
  if (!isValidLocale(params.locale) || !isValidCountry(params.country)) {
    return notFound();
  }

  // the party layout validates `partyId` (redirect or 404) for this segment
  redirect(
    partyPath(
      params.locale,
      params.country,
      params.partyId as ReceiverId,
      "origin/overview",
    ),
  );
}
