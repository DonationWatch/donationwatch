import type { ReceiverId } from "@donationwatch/core/types/donation";

import { getPrimaryPartySubPage } from "@donationwatch/core/utils/party";
import {
  isValidCountry,
  isValidLocale,
} from "@donationwatch/core/utils/validate";
import { getCountryConfig } from "@donationwatch/data/queries/get-country-config";
import { notFound, redirect } from "next/navigation";

import { partyPath } from "@/utils/entity-routes";

export default async function PartyPage(
  props: PageProps<"/[locale]/[country]/party/[partyId]">,
) {
  const params = await props.params;
  if (!isValidLocale(params.locale) || !isValidCountry(params.country)) {
    return notFound();
  }

  const countryConfig = await getCountryConfig(params.country);
  const subPage = getPrimaryPartySubPage(countryConfig);

  // the party layout validates `partyId` (redirect or 404) for this segment
  redirect(
    partyPath(
      params.locale,
      params.country,
      params.partyId as ReceiverId,
      subPage,
    ),
  );
}
