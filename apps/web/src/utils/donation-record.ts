import type { TrackedCountry } from "@donationwatch/core/types/country";
import type { CountryConfig } from "@donationwatch/core/types/country-config";
import type {
  DonationType,
  ReceiverId,
} from "@donationwatch/core/types/donation";
import type { DonorType } from "@donationwatch/core/types/donor";
import type {
  DonationId,
  DonorId,
  PartyId,
} from "@donationwatch/core/utils/entity-id";
import type { ConstLocale } from "@donationwatch/core/utils/locales";
import type { SourceNotice } from "@donationwatch/core/utils/source-terms";
import type { FoundDonation } from "@donationwatch/data/queries/donation-lookup";

import {
  AddressField,
  DonationField,
} from "@donationwatch/core/types/donation";
import { PROD_URL } from "@donationwatch/core/utils/config";
import { partyIdFor } from "@donationwatch/core/utils/entity-id";
import { Features, hasFeature } from "@donationwatch/core/utils/features";
import { sourceNoticeFor } from "@donationwatch/core/utils/source-terms";

import {
  donationPath,
  donorPath,
  methodologyIdentifiersPath,
  partyPath,
} from "./entity-routes";
import {
  externalDonationUrl,
  sourceDocumentRef,
} from "./external-donation-url";

/**
 * One donation as served by the donation page, its JSON-LD and
 * `?format=json`: everything a citation or verification script needs.
 *
 * This is the open layer: only fields derived from the official
 * disclosures. Keep enrichment (registry ids, resolved entities, id lineage)
 * out of this record, because `license` covers every field in it.
 *
 * `license` is DonationWatch's own (CC BY 4.0, or CC BY-SA 4.0 under a
 * share-alike source). The source's records stay under `source.terms`, and
 * `source.reuse` says how far those let the record be reused.
 */
export interface DonationRecord extends SourceNotice {
  id: DonationId;
  url: string;
  country: TrackedCountry;
  amount: number;
  currency: string;
  date: string;
  donationType?: DonationType;
  donor: {
    id: DonorId;
    name: string;
    type?: DonorType;
    url: string;
  };
  party: {
    id: PartyId;
    receiverId: ReceiverId;
    name: string;
    url: string;
  };
  state?: string;
  originalReceiver?: string;
  // official upstream reference: the source's own id of the donation (e.g. a
  // UK Electoral Commission ref) or the document that lists it ("BT-Drs. …")
  sourceRef?: string;
  sourceRefUrl?: string;
  methodologyUrl: string;
}

export const buildDonationRecord = ({
  found,
  countryConfig,
  locale,
  donorName,
  partyName,
  dataDate,
}: {
  found: Pick<FoundDonation, "donation" | "donationId" | "donorId" | "country">;
  countryConfig: CountryConfig;
  locale: ConstLocale;
  donorName: string;
  partyName: string;
  // ISO date of the country's last data update, for the credit line
  dataDate?: string;
}): DonationRecord => {
  const { donation, donationId, donorId, country } = found;
  const receiverId = donation[DonationField.Receiver];
  // `DonationField.Id` is an official reference only for these countries;
  // elsewhere it is a positional row index and not exposed
  const sourceId = hasFeature(countryConfig, Features.ExternalDonationIds)
    ? donation[DonationField.Id]
    : undefined;
  const rawDocument = donation[DonationField.SourceDocument];
  const sourceDocument = rawDocument
    ? sourceDocumentRef(country, rawDocument)
    : undefined;
  const sourceRef = sourceId ?? sourceDocument?.name;
  const notice = sourceNoticeFor(country, {
    dataDate,
    sourceDocument: sourceDocument?.name,
    source: countryConfig.source,
  });

  return {
    id: donationId,
    url: `${PROD_URL}${donationPath(locale, donationId)}`,
    country,
    amount: donation[DonationField.Amount],
    currency: countryConfig.currency,
    date: donation[DonationField.Date],
    donationType: donation[DonationField.DonationType],
    donor: {
      id: donorId,
      name: donorName,
      type: donation[DonationField.DonorType],
      url: `${PROD_URL}${donorPath(locale, country, donorId)}#${donationId}`,
    },
    party: {
      id: partyIdFor(countryConfig, receiverId),
      receiverId,
      name: partyName,
      url: `${PROD_URL}${partyPath(locale, country, receiverId)}`,
    },
    state: donation[DonationField.Address]?.[AddressField.State],
    originalReceiver: donation[DonationField.OriginalReceiver],
    sourceRef,
    sourceRefUrl: sourceId
      ? externalDonationUrl(country, sourceId)
      : sourceDocument?.url,
    source: notice.source,
    methodologyUrl: `${PROD_URL}${methodologyIdentifiersPath(locale, country)}`,
    license: notice.license,
    attribution: notice.attribution,
  };
};

/**
 * A Wikidata reference for QuickStatements: reference URL (P854) and
 * retrieved date (P813, day precision).
 */
export const wikidataReference = (url: string, retrieved: string): string =>
  `S854\t"${url}"\tS813\t+${retrieved}T00:00:00Z/11`;
