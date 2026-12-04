import type { TrackedCountry } from "@donationwatch/core/types/country";
import type { CountryConfig } from "@donationwatch/core/types/country-config";
import type { ReceiverId } from "@donationwatch/core/types/donation";

import { getParty } from "../config/parties";

export {
  isValidCountry,
  isValidLocale,
  isValidMetadataLocale,
} from "@donationwatch/core/utils/validate";

export const isValidParty = (
  partyId: string,
  countryConfig: CountryConfig | TrackedCountry,
): partyId is ReceiverId => {
  const countryId =
    typeof countryConfig === "string" ? countryConfig : countryConfig.id;

  return getParty(countryId, partyId as ReceiverId) !== undefined;
};
