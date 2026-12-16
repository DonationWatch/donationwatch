import type { CountryConfig } from "@donationwatch/core/types/country-config";

import "server-only";
import type { ConstLocale } from "@donationwatch/core/utils/locales";

import { DonationField } from "@donationwatch/core/types/donation";
import { getDonorName, isPooledDonor } from "@donationwatch/core/utils/donor";
import { getLongName } from "@donationwatch/core/utils/party";
import { getParty } from "@donationwatch/data/config/parties";
import { getCountryConfig } from "@donationwatch/data/queries/get-country-config";
import { getDonationById } from "@donationwatch/data/queries/server-loaders";
import { getTranslations } from "next-intl/server";
import { cache } from "react";

import { dataDateFor } from "@/utils/data-date";

import { buildDonationRecord, type DonationRecord } from "./donation-record";

export interface LoadedDonation {
  record: DonationRecord;
  /** The donor entry pools many donors, so it is no person or organization. */
  isPooledDonor: boolean;
  countryConfig: CountryConfig;
}

/**
 * Load one donation by its canonical `txn_` id (one donor shard, no index).
 * `null` when the id is unknown: the record changed or was withdrawn upstream.
 */
export const loadDonationRecord = cache(
  async (
    locale: ConstLocale,
    donationId: string,
  ): Promise<LoadedDonation | null> => {
    const found = await getDonationById(donationId);
    if (!found) return null;

    const [countryConfig, tCommon] = await Promise.all([
      getCountryConfig(found.country),
      getTranslations({ locale, namespace: "common" }),
    ]);
    const receiverId = found.donation[DonationField.Receiver];
    const party = getParty(found.country, receiverId);

    return {
      isPooledDonor: isPooledDonor(found.donation[DonationField.DonorName]),
      countryConfig,
      record: buildDonationRecord({
        found,
        countryConfig,
        locale,
        donorName: getDonorName(
          found.donation[DonationField.DonorName],
          tCommon,
        ),
        partyName: party ? getLongName(party) : receiverId,
        dataDate: dataDateFor(found.country),
      }),
    };
  },
);
