import { TrackedCountry } from "@donationwatch/core/types/country";

const externalUrls: Partial<Record<TrackedCountry, (id: string) => string>> = {
  [TrackedCountry.unitedkingdom]: (id: string) =>
    `https://search.electoralcommission.org.uk/English/Donations/${id}`,
  [TrackedCountry.latvia]: (id: string) =>
    `https://info.knab.gov.lv/donations/show?public_id=${id}`,
};

/** The official upstream page for a donation's source reference, if any. */
export const externalDonationUrl = (
  country: TrackedCountry,
  sourceRef: string,
): string | undefined => externalUrls[country]?.(sourceRef);
