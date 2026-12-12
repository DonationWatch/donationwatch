/* eslint-disable react/no-unknown-property */

import type { JSX, PropsWithChildren, ReactNode } from "react";
import type { SatoriOptions } from "satori";

import {
  RANK_BADGE_COLORS,
  RANK_BADGE_FALLBACK_TEXT,
} from "@donationwatch/ui/lib/rank-badge-styles";
import { Resvg } from "@resvg/resvg-js";
import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import satori from "satori";

import type { PartyGradientSlice, UkChartFooterMeta } from "./uk-quarter-stats";

import { formatChartDisclaimerLine } from "./uk-quarter-stats";

const execFileAsync = promisify(execFile);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FONTS_DIR = path.resolve(__dirname, "../../social-images/fonts");

export const CARD_WIDTH = 1200;
export const CARD_HEIGHT = 675;
export const RENDER_WIDTH = 2400;
// Outer margin (2 * 14) + sheet border (2 * 1) + horizontal content padding (2 * 36)
export const CONTENT_INNER_WIDTH = CARD_WIDTH - 28 - 2 - 72;

export const THEME = {
  appCanvas: "#F6F9FC",
  bgSurface: "#FFFFFF",
  bgSubtle: "#F4F4F5",
  border: "#E4E4E7",
  borderStrong: "#D4D4D8",
  axisBaseline: "#52525B",
  rowDivider: "#ECECEF",
  brandPrimary: "#4338CA",
  accent: "#374785",
  accentSoft: "#EEF2FF",
  accentBorder: "#C7D2FE",
  textPrimary: "#18181B",
  textSecondary: "#52525B",
  textMuted: "#71717A",
  positiveText: "#15803D",
  negativeText: "#B91C1C",
  neutralText: "#71717A",
  publicFundFill: "#CBD5E1",
} as const;

export const ENTITY_COLORS = {
  individuals: "#374785",
  companies: "#5B8BA0",
  tradeUnions: "#B85C5C",
  publicFunds: "#CBD5E1",
  other: "#C49A6C",
} as const;

export const ENTITY_TEXT_COLORS = {
  individuals: "#FFFFFF",
  companies: "#FFFFFF",
  tradeUnions: "#FFFFFF",
  publicFunds: "#334155",
  other: "#FFFFFF",
} as const;

export const ENTITY_LABELS = {
  individuals: "Individuals",
  companies: "Companies",
  tradeUnions: "Trade Unions",
  publicFunds: "Public Funds",
  other: "Other",
} as const;

let cachedFonts: SatoriOptions["fonts"] | null = null;
const fontPaths = [
  { name: "NotoSans", file: "NotoSans-Regular.ttf", weight: 400 as const },
  { name: "NotoSans", file: "NotoSans-Medium.ttf", weight: 500 as const },
  { name: "NotoSans", file: "NotoSans-SemiBold.ttf", weight: 600 as const },
  {
    name: "NotoSansMath",
    file: "NotoSansMath-Regular.ttf",
    weight: 400 as const,
  },
];

const loadFonts = async (): Promise<SatoriOptions["fonts"]> => {
  if (cachedFonts) return cachedFonts;
  cachedFonts = await Promise.all(
    fontPaths.map(async (f) => ({
      name: f.name,
      data: await fs.readFile(path.join(FONTS_DIR, f.file)),
      style: "normal" as const,
      weight: f.weight,
    })),
  );
  return cachedFonts;
};

export const renderChartToPng = async (
  element: JSX.Element,
): Promise<Buffer> => {
  const fonts = await loadFonts();
  const svg = await satori(element, {
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    fonts,
    // Snap edges and baselines to the pixels of the RENDER_WIDTH raster.
    pointScaleFactor: RENDER_WIDTH / CARD_WIDTH,
  });

  const resvg = new Resvg(svg, {
    fitTo: {
      mode: "width",
      value: RENDER_WIDTH,
    },
    font: {
      fontFiles: fontPaths.map((f) => path.join(FONTS_DIR, f.file)),
      loadSystemFonts: false,
      defaultFontFamily: "NotoSans",
    },
  });

  return resvg.render().asPng();
};

export const optimizePngBestEffort = async (
  filePath: string,
): Promise<void> => {
  try {
    await execFileAsync("oxipng", ["-o", "2", "--strip", "safe", filePath]);
  } catch {
    // oxipng is optional in some environments; ignore if unavailable
  }
};

const parseHexRgb = (hex: string): [number, number, number] | null => {
  const raw = hex.replace("#", "");
  const clean =
    raw.length === 3
      ? `${raw[0]}${raw[0]}${raw[1]}${raw[1]}${raw[2]}${raw[2]}`
      : raw;
  if (clean.length !== 6) return null;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return null;
  return [r, g, b];
};

export const hexWithAlpha = (hex: string, alpha: number): string => {
  const rgb = parseHexRgb(hex);
  if (!rgb) return hex;
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`;
};

export const isLightColor = (hex: string): boolean => {
  const rgb = parseHexRgb(hex);
  if (!rgb) return false;
  const luminance = 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2];
  return luminance > 205;
};

export const lightColorBorderStyle = (hex: string): { border?: string } => {
  return isLightColor(hex)
    ? { border: "1px solid rgba(24, 24, 27, 0.18)" }
    : {};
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
    ticks.push(Math.round(v));
  }
  return { niceMax, ticks };
};

export interface HeaderStat {
  label: string;
  value: string;
  tone?: "default" | "positive" | "negative" | "accent";
}

const DonationWatchLogo = ({ size = 15 }: { size?: number }) => (
  <svg
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    viewBox="0 0 42 42"
  >
    <g strokeWidth="1.9">
      <path
        d="M10 10c0-1.8 1.2-3 3-3h16c1.8 0 3 1.2 3 3v25H10ZM34 35H8M14 20.3h8"
        strokeWidth="3.059"
      />
      <path d="M26.9 16.2a6.4 6.4 0 1 0 0 8.3" strokeWidth="3.059" />
    </g>
    <g transform="matrix(1.82 0 0 1.82 -9.3 -10.6)" strokeWidth="1.6">
      <path d="M6.8 27.2V25c0-1.6 1.1-2.7 2.7-2.7h1.0" />
      <path d="M22.8 22.3h1.0c1.6 0 2.7 1.1 2.7 2.7v2.2" />
    </g>
  </svg>
);

export const SocialRankBadge = ({ rank }: { rank: number }) => {
  const spec = RANK_BADGE_COLORS[rank];
  return (
    <div
      style={{
        display: "flex",
        minWidth: "36px",
        flexShrink: 0,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: "6px",
        padding: "5px 6px",
        fontSize: "13px",
        fontWeight: 600,
        lineHeight: 1,
        color: spec ? spec.text : RANK_BADGE_FALLBACK_TEXT,
        ...(spec
          ? {
              backgroundImage: `linear-gradient(to right, ${spec.from}, ${spec.to})`,
            }
          : {}),
      }}
    >
      #{rank}
    </div>
  );
};

export const SocialChartFrame = ({
  kicker,
  headline,
  subtitle,
  stats = [],
  gradientColors,
  footerMeta,
  extraNotes = [],
  deepLinkPath,
  children,
}: PropsWithChildren<{
  kicker: string;
  headline: string;
  subtitle: string;
  stats?: HeaderStat[];
  gradientColors: PartyGradientSlice[];
  footerMeta: UkChartFooterMeta;
  extraNotes?: string[];
  deepLinkPath: string;
}>) => {
  const disclaimerLine = formatChartDisclaimerLine(footerMeta, extraNotes);
  const slashIndex = deepLinkPath.indexOf("/");
  const brandDomain =
    slashIndex >= 0 ? deepLinkPath.slice(0, slashIndex) : deepLinkPath;
  const brandPath = slashIndex >= 0 ? deepLinkPath.slice(slashIndex) : "";

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        width: `${CARD_WIDTH}px`,
        height: `${CARD_HEIGHT}px`,
        backgroundColor: THEME.appCanvas,
        fontFamily: "NotoSans, NotoSansMath",
        color: THEME.textPrimary,
      }}
    >
      {/* Top Application Brand Bar on #F6F9FC canvas */}
      <div
        style={{
          display: "flex",
          height: "48px",
          flexShrink: 0,
          alignItems: "center",
          justifyContent: "space-between",
          padding: "8px 24px 4px",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "9px",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: "28px",
              height: "28px",
              borderRadius: "6px",
              backgroundColor: THEME.brandPrimary,
              color: "#FFFFFF",
            }}
          >
            <DonationWatchLogo size={18} />
          </div>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              lineHeight: 1.15,
            }}
          >
            <div
              style={{
                display: "flex",
                fontSize: "11px",
                fontWeight: 500,
                color: THEME.textSecondary,
              }}
            >
              DonationWatch
            </div>
            <div
              style={{
                display: "flex",
                fontSize: "13.5px",
                fontWeight: 600,
                color: THEME.textPrimary,
              }}
            >
              United Kingdom
            </div>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            fontSize: "12.5px",
            fontWeight: 500,
            color: THEME.textSecondary,
          }}
        >
          {kicker}
        </div>
      </div>

      {/* White Rounded Main Content Sheet (SidebarInset + AbsoluteMultipleColorsGradient) */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          flex: 1,
          margin: "0 14px 14px",
          backgroundColor: THEME.bgSurface,
          borderRadius: "12px",
          border: `1px solid ${THEME.border}`,
          boxShadow: "0 1px 3px rgba(15, 23, 42, 0.06)",
          overflow: "hidden",
          position: "relative",
          minHeight: 0,
        }}
      >
        {/* Multi-Party Color Bar at top of sheet */}
        <div
          style={{
            display: "flex",
            margin: "8px 10px 0",
            height: "5px",
            borderRadius: "999px",
            overflow: "hidden",
            flexShrink: 0,
          }}
        >
          {gradientColors.map((slice, idx) => (
            <div
              key={`${slice.color}-${idx}`}
              style={{
                display: "flex",
                backgroundColor: slice.color,
                width: `${slice.width}%`,
                height: "100%",
              }}
            />
          ))}
        </div>

        {/* Subtle Downward Color Fade Overlay */}
        <div
          style={{
            display: "flex",
            position: "absolute",
            top: "13px",
            left: "10px",
            right: "10px",
            height: "88px",
          }}
        >
          {gradientColors.map((slice, idx) => (
            <div
              key={`${slice.color}-fade-${idx}`}
              style={{
                display: "flex",
                width: `${slice.width}%`,
                height: "100%",
                backgroundImage: `linear-gradient(180deg, ${hexWithAlpha(slice.color, 0.09)} 0%, ${hexWithAlpha(slice.color, 0)} 100%)`,
              }}
            />
          ))}
        </div>

        {/* Sheet Header */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            padding: "16px 36px 14px",
            borderBottom: `1px solid ${THEME.border}`,
            position: "relative",
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              flex: 1,
              paddingRight: "28px",
            }}
          >
            <div
              style={{
                display: "flex",
                fontSize: "21px",
                fontWeight: 600,
                lineHeight: 1.24,
                color: THEME.textPrimary,
                letterSpacing: "-0.01em",
              }}
            >
              {headline}
            </div>

            <div
              style={{
                display: "flex",
                fontSize: "13px",
                fontWeight: 400,
                lineHeight: 1.38,
                color: THEME.textSecondary,
                marginTop: "4px",
              }}
            >
              {subtitle}
            </div>
          </div>

          {/* Clean Hairline-Separated Inline Stats */}
          {stats.length > 0 ? (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                flexShrink: 0,
                paddingTop: "4px",
              }}
            >
              {stats.map((stat, idx) => {
                const valueColor =
                  stat.tone === "positive"
                    ? THEME.positiveText
                    : stat.tone === "negative"
                      ? THEME.negativeText
                      : stat.tone === "accent"
                        ? THEME.accent
                        : THEME.textPrimary;

                return (
                  <div
                    key={stat.label}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      paddingLeft: idx > 0 ? "18px" : "0px",
                      paddingRight: idx < stats.length - 1 ? "18px" : "0px",
                      borderLeft:
                        idx > 0 ? `1px solid ${THEME.border}` : "none",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        fontSize: "11.5px",
                        fontWeight: 500,
                        color: THEME.textMuted,
                      }}
                    >
                      {stat.label}
                    </div>
                    <div
                      style={{
                        display: "flex",
                        fontSize: "19px",
                        fontWeight: 600,
                        color: valueColor,
                        marginTop: "2px",
                      }}
                    >
                      {stat.value}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : null}
        </div>

        {/* Main Content */}
        <div
          style={{
            display: "flex",
            flex: 1,
            padding: "18px 36px 16px",
            minHeight: 0,
            position: "relative",
          }}
        >
          {children}
        </div>

        {/* Quiet Editorial Disclaimer Footer */}
        <div
          style={{
            display: "flex",
            height: "52px",
            flexShrink: 0,
            alignItems: "center",
            justifyContent: "space-between",
            padding: "0 36px",
            backgroundColor: THEME.bgSurface,
            borderTop: `1px solid ${THEME.border}`,
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              justifyContent: "center",
            }}
          >
            <div
              style={{
                display: "flex",
                fontSize: "11.5px",
                fontWeight: 600,
                color: THEME.textSecondary,
              }}
            >
              {footerMeta.buildLine}
            </div>
            <div
              style={{
                display: "flex",
                fontSize: "11px",
                fontWeight: 400,
                color: THEME.textMuted,
                marginTop: "1px",
              }}
            >
              {disclaimerLine}
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "6px",
              fontSize: "12px",
              fontWeight: 400,
              color: THEME.textMuted,
              flexShrink: 0,
            }}
          >
            <div style={{ display: "flex", color: THEME.brandPrimary }}>
              <DonationWatchLogo size={15} />
            </div>
            <div style={{ display: "flex", alignItems: "center" }}>
              <div
                style={{
                  display: "flex",
                  color: THEME.textPrimary,
                  fontWeight: 500,
                }}
              >
                {brandDomain}
              </div>
              {brandPath ? (
                <div
                  style={{
                    display: "flex",
                    color: THEME.textMuted,
                    fontWeight: 400,
                  }}
                >
                  {brandPath}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const LegendSwatch = ({
  color,
  label,
}: {
  color: string;
  label: string;
}): ReactNode => (
  <div
    style={{
      display: "flex",
      alignItems: "center",
      gap: "6px",
      fontSize: "12px",
      fontWeight: 500,
      color: THEME.textSecondary,
    }}
  >
    <div
      style={{
        display: "flex",
        width: "10px",
        height: "10px",
        borderRadius: "2px",
        backgroundColor: color,
      }}
    />
    <div style={{ display: "flex" }}>{label}</div>
  </div>
);

export const MultiColorSwatch = ({
  colors,
  label,
}: {
  colors: string[];
  label: string;
}): ReactNode => {
  const slices = colors.length > 0 ? colors.slice(0, 3) : [THEME.accent];
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
      <div
        style={{
          display: "flex",
          width: "15px",
          height: "10px",
          borderRadius: "2px",
          overflow: "hidden",
          flexShrink: 0,
        }}
      >
        {slices.map((color, idx) => (
          <div
            key={`${color}-${idx}`}
            style={{
              display: "flex",
              flex: 1,
              height: "100%",
              backgroundColor: color,
            }}
          />
        ))}
      </div>
      <div
        style={{
          display: "flex",
          fontSize: "12px",
          fontWeight: 500,
          color: THEME.textSecondary,
        }}
      >
        {label}
      </div>
    </div>
  );
};
