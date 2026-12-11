import type { TrackedCountry } from "@donationwatch/core/types/country";
import type { CountryConfig } from "@donationwatch/core/types/country-config";
import type { ReceiverId } from "@donationwatch/core/types/donation";
import type { ImageLocale } from "@donationwatch/core/utils/locales";

import { PartyField } from "@donationwatch/core/types/party";
import { preliminaryPeriod } from "@donationwatch/core/utils/date";
import {
  formatCompactCountryCurrency,
  formatDate,
  formatNumber,
} from "@donationwatch/core/utils/formatter";
import { getParty } from "@donationwatch/data/config/parties";
import { getBuild } from "@donationwatch/data/loader/build";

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

const RANDOM_COLOR_MARKER = "#FF00FF";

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

const parseHexRgb = (hex: string): [number, number, number] | null => {
  const raw = hex.replace("#", "");
  const clean =
    raw.length === 3
      ? `${raw[0]}${raw[0]}${raw[1]}${raw[1]}${raw[2]}${raw[2]}`
      : raw;
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return [r, g, b];
};

export const hexWithAlpha = (hex: string, alpha: number): string => {
  const rgb = parseHexRgb(hex);
  if (!rgb) return hex;
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`;
};

export const resolvePartyColor = (partyColor?: string): string => {
  if (partyColor && partyColor.toUpperCase() !== RANDOM_COLOR_MARKER) {
    return partyColor;
  }
  return "#64748B";
};

export const truncateText = (text: string, maxLen: number): string => {
  if (text.length <= maxLen) return text;
  if (maxLen <= 3) return text.slice(0, Math.max(0, maxLen));
  return `${text.slice(0, maxLen - 3).trimEnd()}...`;
};

export const niceAxisTicks = (
  maxValue: number,
  tickCount = 4,
): { niceMax: number; ticks: number[] } => {
  if (maxValue <= 0) {
    return { niceMax: 1, ticks: [0, 1] };
  }
  const roughStep = maxValue / tickCount;
  const magnitude = Math.pow(10, Math.floor(Math.log10(roughStep)));
  const normalized = roughStep / magnitude;
  let niceNormalized = 10;
  if (normalized <= 1) niceNormalized = 1;
  else if (normalized <= 1.5) niceNormalized = 1.5;
  else if (normalized <= 2) niceNormalized = 2;
  else if (normalized <= 2.5) niceNormalized = 2.5;
  else if (normalized <= 5) niceNormalized = 5;

  const step = niceNormalized * magnitude;
  const niceMax = Math.ceil(maxValue / step) * step;
  const ticks: number[] = [];
  for (let v = 0; v <= niceMax + step * 0.001; v += step) {
    ticks.push(v);
  }
  return { niceMax, ticks };
};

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
  const total = positive.reduce((acc, item) => acc + item.value, 0);
  if (total <= 0) {
    return [{ color: OG_THEME.brandPrimary, width: 100 }];
  }

  const head = positive.slice(0, maxSlices);
  const headSum = head.reduce((acc, item) => acc + item.value, 0);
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
  {
    label: t("donation_count"),
    value: formatNumber(locale, count),
  },
];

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

  const secondaryParts: string[] = [
    t("over_min_public_amount", {
      amount: formatCompactCountryCurrency(
        locale,
        country.minPublicDonationAmount,
        country,
      ),
    }),
  ];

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
