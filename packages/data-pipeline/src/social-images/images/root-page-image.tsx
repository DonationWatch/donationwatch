/* eslint-disable react/no-unknown-property */

import type { TrackedCountry } from "@donationwatch/core/types/country";
import type { CountryConfig } from "@donationwatch/core/types/country-config";
import type { ImageLocale } from "@donationwatch/core/utils/locales";
import type { PartyYearStatsByYear } from "@donationwatch/data/loader/party-year-stats";

import { PartyStatField } from "@donationwatch/core/types/party-stats";
import { formatNumber } from "@donationwatch/core/utils/formatter";
import { truncate } from "@donationwatch/core/utils/string";
import { getPartiesSync } from "@donationwatch/data/config/parties";

import type { CreateTranslator } from "../utils";

import { OgFrame } from "../components/og-frame";
import { OG_THEME } from "../components/og-helpers";

export const RootPageImage = async (
  locale: ImageLocale,
  getTranslations: CreateTranslator,
  countryDatas: [TrackedCountry, CountryConfig, PartyYearStatsByYear][],
) => {
  const t = getTranslations();
  let trackedParties = 0;
  let trackedDonations = 0;

  countryDatas.forEach(([, countryConfig, partyYearSums]) => {
    trackedParties += getPartiesSync(countryConfig.id).length;

    Object.values(partyYearSums).forEach((partyYearSum) => {
      Object.values(partyYearSum).forEach((stats) => {
        trackedDonations += stats[PartyStatField.Count];
      });
    });
  });

  const metrics = [
    {
      label: t("root.stats.countries"),
      value: formatNumber(locale, countryDatas.length),
      accent: true,
    },
    {
      label: t("root.stats.parties"),
      value: formatNumber(locale, trackedParties),
      accent: false,
    },
    {
      label: t("root.stats.donations"),
      value: formatNumber(locale, trackedDonations),
      accent: false,
    },
  ];

  const rawSub = t("root.subtitle");
  const firstSentenceEnd = rawSub.indexOf(".");
  const footerSecondary =
    firstSentenceEnd > 0
      ? rawSub.slice(0, firstSentenceEnd + 1)
      : truncate(rawSub, 118);

  return (
    <OgFrame
      contextTitle={t("home.hero.subtitle_no_country")}
      kicker=""
      headline="DonationWatch"
      subtitle={t("root.title")}
      gradientColors={[{ color: OG_THEME.brandPrimary, width: 100 }]}
      footerPrimary={t("root.countries.title")}
      footerSecondary={footerSecondary}
    >
      <div
        style={{
          display: "flex",
          flex: 1,
          alignItems: "center",
        }}
      >
        {metrics.map((metric, idx) => (
          <div
            key={metric.label}
            style={{
              display: "flex",
              flexDirection: "column",
              flex: 1,
              paddingLeft: idx > 0 ? "22px" : "0px",
              paddingRight: idx < metrics.length - 1 ? "22px" : "0px",
              borderLeft: idx > 0 ? `1px solid ${OG_THEME.border}` : "none",
            }}
          >
            <div
              style={{
                display: "flex",
                fontSize: "46px",
                fontWeight: 600,
                lineHeight: 1.08,
                color: metric.accent
                  ? OG_THEME.brandPrimary
                  : OG_THEME.textPrimary,
              }}
            >
              {metric.value}
            </div>
            <div
              style={{
                display: "flex",
                fontSize: "18px",
                fontWeight: 500,
                color: OG_THEME.textSecondary,
                marginTop: "6px",
              }}
            >
              {metric.label}
            </div>
          </div>
        ))}
      </div>
    </OgFrame>
  );
};
