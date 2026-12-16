/* eslint-disable react/no-unknown-property */

import type { CountryConfig } from "@donationwatch/core/types/country-config";
import type { ReceiverId } from "@donationwatch/core/types/donation";
import type { ImageLocale } from "@donationwatch/core/utils/locales";
import type { PropsWithChildren } from "react";

import { PartyField } from "@donationwatch/core/types/party";
import { formatCompactCountryCurrency } from "@donationwatch/core/utils/formatter";
import { truncate } from "@donationwatch/core/utils/string";
import { getParty } from "@donationwatch/data/config/parties";
import {
  RANK_BADGE_COLORS,
  RANK_BADGE_FALLBACK_TEXT,
} from "@donationwatch/ui/lib/rank-badge-styles";

import { hexWithAlpha, resolvePartyColor } from "../chart-helpers";
import { THUMBNAIL_SIZE } from "../utils";
import {
  OG_THEME,
  type OgAxisLayout,
  type OgGradientSlice,
  type OgHeaderStat,
  formatSharePct,
} from "./og-helpers";

// Clip-free Satori-safe SVG logo matching packages/ui/src/components/page-logo.tsx
export const OgLogo = ({ size = 15 }: { size?: number }) => (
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

export const OgRankBadge = ({ rank }: { rank: number }) => {
  const spec = RANK_BADGE_COLORS[rank];
  return (
    <div
      style={{
        display: "flex",
        minWidth: "38px",
        flexShrink: 0,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: "5px",
        padding: "4px 7px",
        fontSize: "14px",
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

export const OG_RANKING_ROW_MAX_HEIGHT = 46;

export const OgRankingRow = ({
  rank,
  label,
  amount,
  share,
  dotColor,
  fontSize = 19,
  shareFontSize = 15,
  showDivider = true,
}: {
  rank: number;
  label: string;
  amount: string;
  share?: string;
  dotColor?: string;
  fontSize?: number;
  shareFontSize?: number;
  showDivider?: boolean;
}) => (
  <div
    style={{
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      flex: 1,
      maxHeight: `${OG_RANKING_ROW_MAX_HEIGHT}px`,
      borderBottom: showDivider ? `1px solid ${OG_THEME.rowDivider}` : "none",
    }}
  >
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: "10px",
        flex: 1,
        minWidth: 0,
        paddingRight: "16px",
      }}
    >
      <OgRankBadge rank={rank} />
      {dotColor ? (
        <div
          style={{
            display: "flex",
            width: "10px",
            height: "10px",
            borderRadius: "999px",
            backgroundColor: dotColor,
            flexShrink: 0,
          }}
        />
      ) : null}
      <div
        style={{
          display: "flex",
          fontSize: `${fontSize}px`,
          fontWeight: 600,
          color: OG_THEME.textPrimary,
          lineHeight: 1.2,
        }}
      >
        {label}
      </div>
    </div>

    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: "12px",
        flexShrink: 0,
      }}
    >
      <div
        style={{
          display: "flex",
          fontSize: `${fontSize}px`,
          fontWeight: 600,
          color: OG_THEME.textPrimary,
        }}
      >
        {amount}
      </div>
      {share ? (
        <div
          style={{
            display: "flex",
            fontSize: `${shareFontSize}px`,
            fontWeight: 500,
            color: OG_THEME.textMuted,
            minWidth: "42px",
            justifyContent: "flex-end",
          }}
        >
          {share}
        </div>
      ) : null}
    </div>
  </div>
);

export const OgRankingList = ({ children }: PropsWithChildren) => (
  <div
    style={{
      display: "flex",
      flexDirection: "column",
      flex: 1,
      justifyContent: "flex-start",
    }}
  >
    {children}
  </div>
);

export const OgPartyRankingList = ({
  countryConfig,
  locale,
  items,
  totalSum,
}: {
  countryConfig: CountryConfig;
  locale: ImageLocale;
  items: Array<[ReceiverId, { sum: number }]>;
  totalSum: number;
}) => (
  <OgRankingList>
    {items.map(([partyId, data], idx) => {
      const party = getParty(countryConfig.id, partyId);
      const partyColor = resolvePartyColor(party?.[PartyField.Color]);
      const partyLabel = party?.[PartyField.Short] || partyId;

      return (
        <OgRankingRow
          key={partyId}
          rank={idx + 1}
          dotColor={partyColor}
          label={truncate(partyLabel, 30)}
          amount={formatCompactCountryCurrency(locale, data.sum, countryConfig)}
          share={formatSharePct(data.sum, totalSum)}
          fontSize={19}
          shareFontSize={15}
          showDivider={idx < items.length - 1}
        />
      );
    })}
  </OgRankingList>
);

export const OgVerticalGridlines = ({ layout }: { layout: OgAxisLayout }) => (
  <div
    style={{
      display: "flex",
      position: "absolute",
      top: 0,
      bottom: 0,
      left: `${layout.leftOffset}px`,
      width: `${layout.width}px`,
    }}
  >
    {layout.ticks.map((tick) => (
      <div
        key={tick}
        style={{
          display: "flex",
          position: "absolute",
          top: 0,
          bottom: 0,
          left: `${(tick / layout.niceMax) * layout.width}px`,
          width: "1px",
          backgroundColor:
            tick === 0 ? OG_THEME.borderStrong : OG_THEME.rowDivider,
        }}
      />
    ))}
  </div>
);

export const OgXAxis = ({
  layout,
  formatTick,
}: {
  layout: OgAxisLayout;
  formatTick: (value: number) => string;
}) => (
  <div
    style={{
      display: "flex",
      marginLeft: `${layout.leftOffset}px`,
      width: `${layout.width}px`,
      height: "24px",
      position: "relative",
      marginTop: "6px",
      borderTop: `1px solid ${OG_THEME.border}`,
    }}
  >
    {layout.ticks.map((tick, idx) => {
      const leftPx = (tick / layout.niceMax) * layout.width;
      const isFirst = idx === 0;
      const isLast = idx === layout.ticks.length - 1;
      return (
        <div
          key={tick}
          style={{
            display: "flex",
            position: "absolute",
            top: "5px",
            left: isFirst
              ? "0px"
              : isLast
                ? `${leftPx - 92}px`
                : `${leftPx - 46}px`,
            width: isFirst ? "auto" : "92px",
            justifyContent: isFirst
              ? "flex-start"
              : isLast
                ? "flex-end"
                : "center",
            fontSize: "13px",
            fontWeight: 500,
            color: OG_THEME.textSecondary,
          }}
        >
          {tick === 0 ? "0" : formatTick(tick)}
        </div>
      );
    })}
  </div>
);

export const OgFrame = ({
  contextTitle,
  kicker,
  headline,
  headlineDotColor,
  subtitle,
  stats = [],
  gradientColors,
  footerPrimary,
  footerSecondary,
  children,
}: PropsWithChildren<{
  contextTitle: string;
  kicker: string;
  headline: string;
  headlineDotColor?: string;
  subtitle?: string;
  stats?: OgHeaderStat[];
  gradientColors: OgGradientSlice[];
  footerPrimary: string;
  footerSecondary: string;
}>) => {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        width: `${THUMBNAIL_SIZE.width}px`,
        height: `${THUMBNAIL_SIZE.height}px`,
        backgroundColor: OG_THEME.appCanvas,
        fontFamily: "NotoSans, NotoSansGeorgian, NotoSansMath, NotoSansTC",
        color: OG_THEME.textPrimary,
      }}
    >
      {/* Top Application Brand Bar */}
      <div
        style={{
          display: "flex",
          height: "36px",
          flexShrink: 0,
          alignItems: "center",
          justifyContent: "space-between",
          padding: "4px 14px 2px",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: "24px",
              height: "24px",
              borderRadius: "6px",
              backgroundColor: OG_THEME.brandPrimary,
              color: "#FFFFFF",
            }}
          >
            <OgLogo size={15} />
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "6px",
            }}
          >
            <div
              style={{
                display: "flex",
                fontSize: "13.5px",
                fontWeight: 600,
                color: OG_THEME.textPrimary,
              }}
            >
              DonationWatch
            </div>
            <div
              style={{
                display: "flex",
                fontSize: "13.5px",
                fontWeight: 400,
                color: "#A1A1AA",
              }}
            >
              ·
            </div>
            <div
              style={{
                display: "flex",
                fontSize: "13.5px",
                fontWeight: 500,
                color: OG_THEME.textSecondary,
              }}
            >
              {truncate(contextTitle, 52)}
            </div>
          </div>
        </div>

        {kicker ? (
          <div
            style={{
              display: "flex",
              fontSize: "13px",
              fontWeight: 500,
              color: OG_THEME.textSecondary,
            }}
          >
            {kicker}
          </div>
        ) : null}
      </div>

      {/* White Rounded Main Sheet */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          flex: 1,
          margin: "0 10px 10px",
          backgroundColor: OG_THEME.bgSurface,
          borderRadius: "10px",
          border: `1px solid ${OG_THEME.border}`,
          overflow: "hidden",
          position: "relative",
          minHeight: 0,
        }}
      >
        {/* Top Color Bar */}
        <div
          style={{
            display: "flex",
            margin: "6px 8px 0",
            height: "7px",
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

        {/* Subtle Downward Color Wash */}
        <div
          style={{
            display: "flex",
            position: "absolute",
            top: "13px",
            left: "8px",
            right: "8px",
            height: "78px",
          }}
        >
          {gradientColors.map((slice, idx) => (
            <div
              key={`${slice.color}-fade-${idx}`}
              style={{
                display: "flex",
                width: `${slice.width}%`,
                height: "100%",
                backgroundImage: `linear-gradient(180deg, ${hexWithAlpha(slice.color, 0.08)} 0%, ${hexWithAlpha(slice.color, 0)} 100%)`,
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
            padding: "12px 24px 11px",
            borderBottom: `1px solid ${OG_THEME.border}`,
            position: "relative",
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              flex: 1,
              paddingRight: "20px",
              minWidth: 0,
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
              }}
            >
              {headlineDotColor ? (
                <div
                  style={{
                    display: "flex",
                    width: "12px",
                    height: "12px",
                    borderRadius: "999px",
                    backgroundColor: headlineDotColor,
                    flexShrink: 0,
                  }}
                />
              ) : null}
              <div
                style={{
                  display: "flex",
                  fontSize: "26px",
                  fontWeight: 600,
                  lineHeight: 1.15,
                  color: OG_THEME.textPrimary,
                  letterSpacing: "-0.015em",
                }}
              >
                {headline}
              </div>
            </div>

            {subtitle ? (
              <div
                style={{
                  display: "flex",
                  fontSize: "14.5px",
                  fontWeight: 400,
                  lineHeight: 1.3,
                  color: OG_THEME.textSecondary,
                  marginTop: "3px",
                }}
              >
                {subtitle}
              </div>
            ) : null}
          </div>

          {stats.length > 0 ? (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                flexShrink: 0,
                paddingTop: "2px",
              }}
            >
              {stats.map((stat, idx) => (
                <div
                  key={stat.label}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    paddingLeft: idx > 0 ? "16px" : "0px",
                    paddingRight: idx < stats.length - 1 ? "16px" : "0px",
                    borderLeft:
                      idx > 0 ? `1px solid ${OG_THEME.border}` : "none",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      fontSize: "12.5px",
                      fontWeight: 500,
                      color: OG_THEME.textSecondary,
                    }}
                  >
                    {stat.label}
                  </div>
                  <div
                    style={{
                      display: "flex",
                      fontSize: "23px",
                      fontWeight: 600,
                      color: stat.accent
                        ? OG_THEME.accent
                        : OG_THEME.textPrimary,
                      marginTop: "2px",
                    }}
                  >
                    {stat.value}
                  </div>
                </div>
              ))}
            </div>
          ) : null}
        </div>

        {/* Main Content */}
        <div
          style={{
            display: "flex",
            flex: 1,
            padding: "10px 24px 10px",
            minHeight: 0,
            position: "relative",
          }}
        >
          {children}
        </div>

        {/* Footer */}
        <div
          style={{
            display: "flex",
            height: "46px",
            flexShrink: 0,
            alignItems: "center",
            justifyContent: "space-between",
            padding: "0 24px",
            backgroundColor: OG_THEME.bgSurface,
            borderTop: `1px solid ${OG_THEME.border}`,
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              justifyContent: "center",
              minWidth: 0,
              paddingRight: "16px",
            }}
          >
            <div
              style={{
                display: "flex",
                fontSize: "12px",
                fontWeight: 600,
                color: OG_THEME.textSecondary,
              }}
            >
              {truncate(footerPrimary, 86)}
            </div>
            <div
              style={{
                display: "flex",
                fontSize: "11.5px",
                fontWeight: 400,
                color: OG_THEME.textMuted,
                marginTop: "1px",
              }}
            >
              {truncate(footerSecondary, 92)}
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "6px",
              fontSize: "12.5px",
              flexShrink: 0,
            }}
          >
            <div style={{ display: "flex", color: OG_THEME.brandPrimary }}>
              <OgLogo size={14} />
            </div>
            <div
              style={{
                display: "flex",
                color: OG_THEME.textPrimary,
                fontWeight: 500,
              }}
            >
              donation.watch
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
