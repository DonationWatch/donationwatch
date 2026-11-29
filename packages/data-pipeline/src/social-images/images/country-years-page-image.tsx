/* eslint-disable react/no-unknown-property */

import type { CountryConfig } from "@donationwatch/core/types/country-config";
import type { ImageLocale } from "@donationwatch/core/utils/locales";
import type { Donation } from "@donationwatch/core/utils/types";
import type { PartyYearsSums } from "@donationwatch/data/loader/party-years-sums";

import { getCountryName } from "@donationwatch/core/utils/countries";
import { formatYearsRange } from "@donationwatch/core/utils/formatter";
import { getPartiesSync } from "@donationwatch/data/config/parties";
import { getPartiesByYears } from "@donationwatch/data/queries/get-parties-by-years";
import { getPartiesSum } from "@donationwatch/data/queries/get-parties-sum";

import type { CreateTranslator } from "../utils";

import { OgFrame, OgPartyRankingList } from "../components/og-frame";
import {
  buildCountryHeaderStats,
  buildLocalizedCountryFooter,
  buildPartyGradientSlices,
} from "../components/og-helpers";

export const CountryYearsPageImage = async (
  locale: ImageLocale,
  getTranslations: CreateTranslator,
  countryConfig: CountryConfig,
  _donations: Donation[],
  years: string[],
  partyYearSums: PartyYearsSums,
) => {
  const t = getTranslations();
  const tCountries = getTranslations("countries");
  const countryName = getCountryName(countryConfig, tCountries);
  const yearsLabel = formatYearsRange(years);

  const parties = getPartiesByYears(years, getPartiesSync(countryConfig.id));
  const { count, sum, sums } = getPartiesSum(
    countryConfig,
    partyYearSums,
    parties,
    years,
  );

  const gradientSlices = buildPartyGradientSlices(countryConfig.id, sums);
  const top5 = sums.slice(0, 5);

  const { footerPrimary, footerSecondary } = buildLocalizedCountryFooter(
    locale,
    getTranslations,
    countryConfig,
  );

  return (
    <OgFrame
      contextTitle={countryName}
      kicker={yearsLabel}
      headline={`${countryName} · ${yearsLabel}`}
      subtitle={t("donations_by_party")}
      gradientColors={gradientSlices}
      stats={buildCountryHeaderStats(locale, t, countryConfig, sum, count)}
      footerPrimary={footerPrimary}
      footerSecondary={footerSecondary}
    >
      <OgPartyRankingList
        countryConfig={countryConfig}
        locale={locale}
        items={top5}
        totalSum={sum}
      />
    </OgFrame>
  );
};
