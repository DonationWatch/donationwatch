/* eslint-disable react/no-unknown-property */

import type { CountryConfig } from "@donationwatch/core/types/country-config";
import type { Donation } from "@donationwatch/core/types/donation";
import type { ImageLocale } from "@donationwatch/core/utils/locales";
import type { BigDonor } from "@donationwatch/data/loader/biggest-donors";

import { getCountryName } from "@donationwatch/core/utils/countries";
import { getDonorName } from "@donationwatch/core/utils/donor";
import { formatYearsRange } from "@donationwatch/core/utils/formatter";
import { truncate } from "@donationwatch/core/utils/string";

import type { PrecomputedDonorData } from "../donation-index";
import type { CreateTranslator } from "../utils";

import { OgFrame, OgPartyRankingList } from "../components/og-frame";
import {
  buildCountryHeaderStats,
  buildLocalizedCountryFooter,
  buildPartyGradientSlices,
} from "../components/og-helpers";
import { computeDonorData } from "../donation-index";

export const DonorImage = async (
  locale: ImageLocale,
  getTranslations: CreateTranslator,
  countryConfig: CountryConfig,
  donor: BigDonor,
  donationsOrData: Donation[] | PrecomputedDonorData,
) => {
  const t = getTranslations();
  const tCommon = getTranslations("common");
  const tCountries = getTranslations("countries");
  const countryName = getCountryName(countryConfig, tCountries);

  const data = Array.isArray(donationsOrData)
    ? computeDonorData(donationsOrData, donor.name)
    : donationsOrData;

  const activePeriod = data.yearRange ? formatYearsRange(data.yearRange) : "";
  const gradientSlices = buildPartyGradientSlices(countryConfig.id, data.sums);
  const top5 = data.sums.slice(0, 5);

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
      headline={truncate(donorDisplayName, 30)}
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
        data.totalSum,
        data.donationCount,
      )}
      footerPrimary={footerPrimary}
      footerSecondary={footerSecondary}
    >
      <OgPartyRankingList
        countryConfig={countryConfig}
        locale={locale}
        items={top5}
        totalSum={data.totalSum}
      />
    </OgFrame>
  );
};
