/* eslint-disable react/no-unknown-property */

import type { CountryConfig } from "@donationwatch/core/types/country-config";
import type { ImageLocale } from "@donationwatch/core/utils/locales";
import type { PartyYearStatsByYear } from "@donationwatch/data/loader/party-year-stats";

import { PartyField } from "@donationwatch/core/types/party";
import { PartyStatField } from "@donationwatch/core/types/party-stats";
import { getCountryName } from "@donationwatch/core/utils/countries";
import {
  formatCompactCountryCurrency,
  formatYearsRange,
} from "@donationwatch/core/utils/formatter";
import { sumBy } from "@donationwatch/core/utils/math";
import { getPartiesSync } from "@donationwatch/data/config/parties";

import type { CreateTranslator } from "../utils";

import { niceAxisTicks, resolvePartyColor } from "../chart-helpers";
import { OgFrame, OgVerticalGridlines, OgXAxis } from "../components/og-frame";
import {
  OG_INNER_WIDTH,
  OG_THEME,
  type OgAxisLayout,
  buildCountryHeaderStats,
  buildGradientSlices,
  buildLocalizedCountryFooter,
} from "../components/og-helpers";

const YEARS_TO_DISPLAY = 5;
const YEAR_COL_W = 58;
const LEFT_GAP = 14;
const RIGHT_GAP = 16;
const VALUE_COL_W = 108;
const BAR_AREA_W =
  OG_INNER_WIDTH - YEAR_COL_W - LEFT_GAP - RIGHT_GAP - VALUE_COL_W;

export const CountryPageImage = async (
  locale: ImageLocale,
  getTranslations: CreateTranslator,
  countryConfig: CountryConfig,
  partyYearSums: PartyYearStatsByYear,
) => {
  const t = getTranslations();
  const tCountries = getTranslations("countries");
  const countryName = getCountryName(countryConfig, tCountries);

  const parties = getPartiesSync(countryConfig.id);
  const partyColorMap = new Map<string, string>(
    parties.map((p) => [
      p[PartyField.Id],
      resolvePartyColor(p[PartyField.Color]),
    ]),
  );

  let totalSum = 0;
  let totalCount = 0;
  const partyAllTimeSums = new Map<string, number>();

  for (const year of countryConfig.years) {
    const yearData = partyYearSums[year] ?? {};
    for (const [partyId, stats] of Object.entries(yearData)) {
      const s = stats[PartyStatField.Sum];
      const c = stats[PartyStatField.Count];
      totalSum += s;
      totalCount += c;
      partyAllTimeSums.set(partyId, (partyAllTimeSums.get(partyId) ?? 0) + s);
    }
  }

  const gradientSlices = buildGradientSlices(
    Array.from(partyAllTimeSums.entries())
      .toSorted(([, a], [, b]) => b - a)
      .map(([partyId, value]) => ({
        color: partyColorMap.get(partyId) ?? OG_THEME.neutralSlice,
        value,
      })),
  );

  const yearsToDisplay =
    countryConfig.years.length > YEARS_TO_DISPLAY
      ? countryConfig.years.slice(countryConfig.years.length - YEARS_TO_DISPLAY)
      : countryConfig.years;

  const yearRows = yearsToDisplay.toReversed().map((year) => {
    const yearData = partyYearSums[year] ?? {};
    const yearSum = sumBy(
      Object.values(yearData),
      (stats) => stats[PartyStatField.Sum],
    );

    return { year, yearSum };
  });

  const maxYearSum = Math.max(...yearRows.map((r) => r.yearSum), 1);
  const { niceMax, ticks } = niceAxisTicks(maxYearSum, 3);
  const axisLayout: OgAxisLayout = {
    leftOffset: YEAR_COL_W + LEFT_GAP,
    width: BAR_AREA_W,
    ticks,
    niceMax,
  };
  const { footerPrimary, footerSecondary } = buildLocalizedCountryFooter(
    locale,
    getTranslations,
    countryConfig,
  );

  const subtitle = `${t("stacked_years.title")} · ${t(
    "over_min_public_amount",
    {
      amount: formatCompactCountryCurrency(
        locale,
        countryConfig.minPublicDonationAmount,
        countryConfig,
      ),
    },
  )}`;

  return (
    <OgFrame
      contextTitle={countryName}
      kicker={formatYearsRange(countryConfig.years)}
      headline={countryName}
      subtitle={subtitle}
      gradientColors={gradientSlices}
      stats={buildCountryHeaderStats(
        locale,
        t,
        countryConfig,
        totalSum,
        totalCount,
      )}
      footerPrimary={footerPrimary}
      footerSecondary={footerSecondary}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          flex: 1,
        }}
      >
        {/* Rows + Vertical Gridlines */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            flex: 1,
            position: "relative",
            justifyContent: "flex-start",
          }}
        >
          <OgVerticalGridlines layout={axisLayout} />

          {yearRows.map((row) => {
            const barWidth = Math.max(
              row.yearSum > 0 ? 4 : 0,
              (row.yearSum / niceMax) * BAR_AREA_W,
            );
            return (
              <div
                key={row.year}
                style={{
                  display: "flex",
                  alignItems: "center",
                  flex: 1,
                  maxHeight: "46px",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    width: `${YEAR_COL_W}px`,
                    marginRight: `${LEFT_GAP}px`,
                    fontSize: "18px",
                    fontWeight: 600,
                    color: OG_THEME.textPrimary,
                    flexShrink: 0,
                  }}
                >
                  {row.year}
                </div>

                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    width: `${BAR_AREA_W}px`,
                    height: "24px",
                  }}
                >
                  {row.yearSum > 0 ? (
                    <div
                      style={{
                        display: "flex",
                        width: `${barWidth}px`,
                        height: "22px",
                        backgroundColor: OG_THEME.brandPrimary,
                        borderRadius: "2px",
                      }}
                    />
                  ) : null}
                </div>

                <div
                  style={{
                    display: "flex",
                    width: `${VALUE_COL_W}px`,
                    marginLeft: `${RIGHT_GAP}px`,
                    justifyContent: "flex-end",
                    fontSize: "18px",
                    fontWeight: 600,
                    color: OG_THEME.textPrimary,
                    flexShrink: 0,
                  }}
                >
                  {formatCompactCountryCurrency(
                    locale,
                    row.yearSum,
                    countryConfig,
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Flat Bottom X-Axis Labels */}
        <OgXAxis
          layout={axisLayout}
          formatTick={(tick) =>
            formatCompactCountryCurrency(locale, tick, countryConfig)
          }
        />
      </div>
    </OgFrame>
  );
};
