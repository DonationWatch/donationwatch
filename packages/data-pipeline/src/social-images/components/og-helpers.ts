import type { TrackedCountry } from "@donationwatch/core/types/country";
import type { CountryConfig } from "@donationwatch/core/types/country-config";
import type { ReceiverId } from "@donationwatch/core/types/donation";
import type { ImageLocale } from "@donationwatch/core/utils/locales";

import { PartyField } from "@donationwatch/core/types/party";
import { preliminaryPeriod } from "@donationwatch/core/utils/date";
import { Features, hasFeature } from "@donationwatch/core/utils/features";
import {
  formatCompactCountryCurrency,
  formatDate,
  formatNumber,
} from "@donationwatch/core/utils/formatter";
import { sumBy } from "@donationwatch/core/utils/math";
import { getParty } from "@donationwatch/data/config/parties";
import { getBuild } from "@donationwatch/data/loader/build";

import { resolvePartyColor } from "../chart-helpers";
import { type CreateTranslator, THUMBNAIL_SIZE } from "../utils";

// Outer margin (2 * 10) + sheet border (2 * 1) + horizontal content padding (2 * 24)
export const OG_INNER_WIDTH = THUMBNAIL_SIZE.width - 20 - 2 - 48;

export const OG_THEME = {
  appCanvas: "#F6F9FC",
  bgSurface: "#FFFFFF",
  bgSubtle: "#F4F4F5",
  border: "#E4E4E7",
  borderStrong: "#D4D4D8",
  rowDivider: "#ECECEF",
  brandPrimary: "#4338CA",
  accent: "#374785",
  textPrimary: "#18181B",
  textSecondary: "#52525B",
  textMuted: "#71717A",
  neutralSlice: "#94A3B8",
} as const;

export interface OgGradientSlice {
  color: string;
  width: number;
}

export interface OgHeaderStat {
  label: string;
  value: string;
  accent?: boolean;
}

export interface OgAxisLayout {
  leftOffset: number;
  width: number;
  ticks: number[];
  niceMax: number;
}

export const formatSharePct = (part: number, total: number): string => {
  if (part <= 0 || total <= 0) return "0%";
  const pct = Math.round((part / total) * 100);
  return pct < 1 ? "<1%" : `${pct}%`;
};

export const buildGradientSlices = (
  items: Array<{ color: string; value: number }>,
  maxSlices = 8,
): OgGradientSlice[] => {
  const positive = items.filter((item) => item.value > 0);
  const total = sumBy(positive, (item) => item.value);
  if (total <= 0) {
    return [{ color: OG_THEME.brandPrimary, width: 100 }];
  }

  const head = positive.slice(0, maxSlices);
  const headSum = sumBy(head, (item) => item.value);
  const tailSum = Math.max(0, total - headSum);

  const slices: OgGradientSlice[] = head.map((item) => ({
    color: item.color,
    width: (item.value / total) * 100,
  }));

  if (tailSum > 0) {
    slices.push({
      color: OG_THEME.neutralSlice,
      width: (tailSum / total) * 100,
    });
  }

  return slices;
};

export const buildPartyGradientSlices = (
  countryId: TrackedCountry,
  sums: Array<[ReceiverId, { sum: number }]>,
): OgGradientSlice[] => {
  return buildGradientSlices(
    sums.map(([partyId, data]) => ({
      color: resolvePartyColor(
        getParty(countryId, partyId)?.[PartyField.Color],
      ),
      value: data.sum,
    })),
  );
};

export const buildCountryHeaderStats = (
  locale: ImageLocale,
  t: ReturnType<CreateTranslator>,
  countryConfig: CountryConfig,
  sum: number,
  count: number,
): OgHeaderStat[] => [
  {
    label: t("sum"),
    value: formatCompactCountryCurrency(locale, sum, countryConfig),
    accent: true,
  },
  // Rows in countries without Features.Donors are yearly party totals, not single donations
  ...(hasFeature(countryConfig, Features.Donors)
    ? [
        {
          label: t("donation_count"),
          value: formatNumber(locale, count),
        },
      ]
    : []),
];

export const buildMinimumAmountText = (
  locale: ImageLocale,
  t: ReturnType<CreateTranslator>,
  country: CountryConfig,
): string =>
  t(
    hasFeature(country, Features.Donors)
      ? "over_min_public_amount"
      : "over_min_party_total",
    {
      amount: formatCompactCountryCurrency(
        locale,
        country.minPublicDonationAmount,
        country,
      ),
    },
  );

export const buildLocalizedCountryFooter = (
  locale: ImageLocale,
  getTranslations: CreateTranslator,
  country: CountryConfig,
): { footerPrimary: string; footerSecondary: string } => {
  const t = getTranslations();

  const buildText = t("footer.build_since", {
    date: formatDate(locale, new Date(getBuild(country.id).t)),
    year: country.minYear,
  });
  const publishedText = t("footer.published_by", {
    source: country.source.name,
  });

  const secondaryParts: string[] = [buildMinimumAmountText(locale, t, country)];

  if (country.knownPartyRequirements) {
    secondaryParts.push(
      t("over_threshold", {
        type:
          country.knownPartyRequirements.count === -1
            ? "sum"
            : country.knownPartyRequirements.sum === -1
              ? "count"
              : "both",
        count: country.knownPartyRequirements.count,
        formattedCount: formatNumber(
          locale,
          country.knownPartyRequirements.count,
        ),
        sum: formatCompactCountryCurrency(
          locale,
          country.knownPartyRequirements.sum,
          country,
        ),
      }),
    );
  }

  const period = preliminaryPeriod(country.years, country.preliminaryDataSince);
  if (period) {
    secondaryParts.push(t("prelim_data", { period }));
  }

  return {
    footerPrimary: `${buildText} · ${publishedText}`,
    footerSecondary: secondaryParts.join(" · "),
  };
};
