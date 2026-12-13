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

/**
 * The official document that lists a donation
 * (`DonationField.SourceDocument`), as the source cites it, with its URL.
 */
export const sourceDocumentRef = (
  country: TrackedCountry,
  document: string,
): { name: string; url?: string } | undefined => {
  if (country !== TrackedCountry.germany) return undefined;
  // "20/14692" -> https://dserver.bundestag.de/btd/20/146/2014692.pdf
  const [term, number] = document.split("/");
  if (!term || !number) return { name: `BT-Drs. ${document}` };
  const paddedTerm = term.padStart(2, "0");
  const paddedNumber = number.padStart(5, "0");
  return {
    name: `BT-Drs. ${document}`,
    url: `https://dserver.bundestag.de/btd/${paddedTerm}/${paddedNumber.slice(0, 3)}/${paddedTerm}${paddedNumber}.pdf`,
  };
};
