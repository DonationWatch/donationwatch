/* eslint-disable react/no-unknown-property */

import type { CountryConfig } from "@donationwatch/core/types/country-config";
import type { ImageLocale } from "@donationwatch/core/utils/locales";
import type { Donation, ReceiverId } from "@donationwatch/core/utils/types";
import type { BigDonor } from "@donationwatch/data/loader/biggest-donors";

import { getCountryName } from "@donationwatch/core/utils/countries";
import { donationYear } from "@donationwatch/core/utils/date";
import { getDonorName } from "@donationwatch/core/utils/donor";
import { formatYearsRange } from "@donationwatch/core/utils/formatter";
import { DonationField } from "@donationwatch/core/utils/types";

import type { CreateTranslator } from "../utils";

import { OgFrame, OgPartyRankingList } from "../components/og-frame";
import {
  buildCountryHeaderStats,
  buildLocalizedCountryFooter,
  buildPartyGradientSlices,
  truncateText,
} from "../components/og-helpers";

export const DonorImage = async (
  locale: ImageLocale,
  getTranslations: CreateTranslator,
  countryConfig: CountryConfig,
  donor: BigDonor,
  donations: Donation[],
) => {
  const t = getTranslations();
  const tCommon = getTranslations("common");
  const tCountries = getTranslations("countries");
  const countryName = getCountryName(countryConfig, tCountries);

  const donorDonations = donations.filter(
    (d) => donor.name === d[DonationField.DonorName],
  );

  let totalSum = 0;
  const partyStats = new Map<ReceiverId, { sum: number; count: number }>();

  for (const d of donorDonations) {
    const amt = d[DonationField.Amount];
    const pid = d[DonationField.Receiver];
    totalSum += amt;
    const prev = partyStats.get(pid) ?? { sum: 0, count: 0 };
    prev.sum += amt;
    prev.count += 1;
    partyStats.set(pid, prev);
  }

  const sums = Array.from(partyStats.entries()).toSorted(
    ([, a], [, b]) => b.sum - a.sum,
  );

  const yearsSorted = donorDonations
    .map(donationYear)
    .filter(Boolean)
    .toSorted();
  const activePeriod =
    yearsSorted.length > 0
      ? formatYearsRange([yearsSorted[0]!, yearsSorted.at(-1)!])
      : "";

  const gradientSlices = buildPartyGradientSlices(countryConfig.id, sums);
  const top5 = sums.slice(0, 5);

  const { footerPrimary, footerSecondary } = buildLocalizedCountryFooter(
    locale,
    getTranslations,
    countryConfig,
  );

  const donorDisplayName = getDonorName(donor.name, tCommon);

  return (
    <OgFrame
      contextTitle={countryName}
      kicker={t("common.donor")}
      headline={truncateText(donorDisplayName, 30)}
      subtitle={
        activePeriod
          ? `${countryName} · ${activePeriod}`
          : `${countryName} · ${t("donations_by_party")}`
      }
      gradientColors={gradientSlices}
      stats={buildCountryHeaderStats(
        locale,
        t,
        countryConfig,
        totalSum,
        donorDonations.length,
      )}
      footerPrimary={footerPrimary}
      footerSecondary={footerSecondary}
    >
      <OgPartyRankingList
        countryConfig={countryConfig}
        locale={locale}
        items={top5}
        totalSum={totalSum}
      />
    </OgFrame>
  );
};
