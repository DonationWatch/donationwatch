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
import type { FoundDonation } from "@donationwatch/data/queries/donation-lookup";

import {
  AddressField,
  DonationField,
} from "@donationwatch/core/types/donation";
import {
  DATA_LICENSE,
  DATA_LICENSE_URL,
  PROD_URL,
  SITE_NAME,
} from "@donationwatch/core/utils/config";
import { partyIdFor } from "@donationwatch/core/utils/entity-id";
import { Features, hasFeature } from "@donationwatch/core/utils/features";

import {
  donationPath,
  donorPath,
  methodologyIdentifiersPath,
  partyPath,
} from "./entity-routes";
import { externalDonationUrl } from "./external-donation-url";

/**
 * One donation as served by the donation page, its JSON-LD and
 * `?format=json`: everything a citation or verification script needs.
 *
 * This is the open CC BY layer: only fields derived from the official
 * disclosures. Keep enrichment (registry ids, resolved entities, id lineage)
 * out of this record, because `license` covers every field in it.
 */
export interface DonationRecord {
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
  // official upstream reference, e.g. a UK Electoral Commission ref
  sourceRef?: string;
  sourceRefUrl?: string;
  source: { name: string; url: string };
  methodologyUrl: string;
  license: { name: string; url: string };
  // ready-to-use credit line, as CC BY 4.0 requires attribution
  attribution: string;
}

export const buildDonationRecord = ({
  found,
  countryConfig,
  locale,
  donorName,
  partyName,
}: {
  found: Pick<FoundDonation, "donation" | "donationId" | "donorId" | "country">;
  countryConfig: CountryConfig;
  locale: ConstLocale;
  donorName: string;
  partyName: string;
}): DonationRecord => {
  const { donation, donationId, donorId, country } = found;
  const receiverId = donation[DonationField.Receiver];
  // `DonationField.Id` is an official reference only for these countries;
  // elsewhere it is a positional row index and not exposed
  const sourceRef = hasFeature(countryConfig, Features.ExternalDonationIds)
    ? donation[DonationField.Id]
    : undefined;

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
    sourceRefUrl: sourceRef
      ? externalDonationUrl(country, sourceRef)
      : undefined,
    source: countryConfig.source,
    methodologyUrl: `${PROD_URL}${methodologyIdentifiersPath(locale, country)}`,
    license: { name: DATA_LICENSE, url: DATA_LICENSE_URL },
    attribution: `${SITE_NAME} (${new URL(PROD_URL).host}), based on ${countryConfig.source.name}`,
  };
};

/**
 * A Wikidata reference for QuickStatements: reference URL (P854) and
 * retrieved date (P813, day precision).
 */
export const wikidataReference = (url: string, retrieved: string): string =>
  `S854\t"${url}"\tS813\t+${retrieved}T00:00:00Z/11`;
