import { getPrimaryPartySubPage } from "@donationwatch/core/utils/party";
import { isValidCountry } from "@donationwatch/core/utils/validate";
import { getCountryConfig } from "@donationwatch/data/queries/get-country-config";
import { notFound, redirect } from "next/navigation";

export default async function PartyPage(
  props: PageProps<"/[locale]/[country]/party/[partyId]">,
) {
  const params = await props.params;
  if (!isValidCountry(params.country)) return notFound();

  const countryConfig = await getCountryConfig(params.country);
  const subPage = getPrimaryPartySubPage(countryConfig);

  redirect(
    `/${params.locale}/${params.country}/party/${params.partyId}/${subPage}`,
  );
}
