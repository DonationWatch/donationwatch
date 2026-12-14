/* eslint-disable react/no-unknown-property */

import { sumBy } from "@donationwatch/core/utils/math";
import { truncate } from "@donationwatch/core/utils/string";

import type { EntityMixBuckets, UkQuarterReport } from "./uk-quarter-stats";

import { hexWithAlpha, niceAxisTicks } from "../../social-images/chart-helpers";
import {
  CONTENT_INNER_WIDTH,
  ENTITY_COLORS,
  ENTITY_LABELS,
  ENTITY_TEXT_COLORS,
  LegendSwatch,
  MultiColorSwatch,
  SocialChartFrame,
  SocialRankBadge,
  THEME,
  lightColorBorderStyle,
} from "./uk-chart-theme";
import {
  UK_SOCIAL_CHART_FILES,
  formatCompactGBP,
  formatCount,
  formatExactGBP,
  formatSignedDelta,
  formatSignedPct,
} from "./uk-quarter-stats";

const QoqDeltaText = ({ pct }: { pct: number | null }) => {
  if (pct === null) {
    return (
      <div
        style={{
          display: "flex",
          justifyContent: "flex-end",
          color: THEME.neutralText,
          fontSize: "13px",
          fontWeight: 600,
          minWidth: "52px",
        }}
      >
        New
      </div>
    );
  }
  const rounded = Math.round(pct);
  const fg =
    rounded > 0
      ? THEME.positiveText
      : rounded < 0
        ? THEME.negativeText
        : THEME.neutralText;

  return (
    <div
      style={{
        display: "flex",
        justifyContent: "flex-end",
        color: fg,
        fontSize: "13px",
        fontWeight: 600,
        minWidth: "52px",
      }}
    >
      {formatSignedPct(pct)}
    </div>
  );
};

// =============================================================================
// Card 1: Party Leaderboard (Private vs Public Split + QoQ Delta)
// =============================================================================
export const PartyLeaderboardCard = ({
  report,
}: {
  report: UkQuarterReport;
}) => {
  const { year, quarter, monthsShortLabel, macro, leaderboard, footerMeta } =
    report;
  const allRows = leaderboard.otherRow
    ? [...leaderboard.rows, leaderboard.otherRow]
    : leaderboard.rows;

  const { niceMax, ticks } = niceAxisTicks(leaderboard.maxTotal, 4);
  const topPrivate = leaderboard.topPrivateParty;
  const topTotal = leaderboard.topTotalParty;

  let headline = `${topTotal?.name ?? "UK parties"} led reported donations in Q${quarter} ${year}`;
  if (
    topPrivate &&
    topTotal &&
    leaderboard.publicFundsChangedTopOrder &&
    topPrivate.partyId !== topTotal.partyId
  ) {
    headline = `${topPrivate.name} led private donations; ${topTotal.name} topped total with public funds`;
  } else if (topPrivate) {
    headline = `${topPrivate.name} led UK party fundraising in Q${quarter} ${year} (${formatCompactGBP(topPrivate.privateSum)} private)`;
  }

  const topPublicParties = [...leaderboard.rows]
    .filter((r) => r.publicSum > 0)
    .toSorted((a, b) => b.publicSum - a.publicSum)
    .slice(0, 2);

  const qoqLead =
    macro.hasPrevQuarter && macro.qoqTotalPct !== null
      ? (() => {
          const rounded = Math.round(macro.qoqTotalPct);
          const verb =
            rounded > 0
              ? `rose ${rounded}%`
              : rounded < 0
                ? `fell ${Math.abs(rounded)}%`
                : "held steady";
          return `Total accepted donations ${verb} from Q${macro.prevQuarter.quarter} to ${formatCompactGBP(macro.totalSum)}`;
        })()
      : `UK parties accepted ${formatCompactGBP(macro.totalSum)} in Q${quarter} ${year}`;

  const subtitle =
    topPublicParties.length >= 2
      ? `${qoqLead}, with public funds adding ${formatCompactGBP(topPublicParties[0]!.publicSum)} to ${topPublicParties[0]!.abbr} and ${formatCompactGBP(topPublicParties[1]!.publicSum)} to ${topPublicParties[1]!.abbr}.`
      : topPublicParties.length === 1
        ? `${qoqLead}, including ${formatCompactGBP(topPublicParties[0]!.publicSum)} in public funds for ${topPublicParties[0]!.abbr}.`
        : `${qoqLead} across ${macro.partyCount} parties (${monthsShortLabel} ${year}).`;

  const qoqTone =
    macro.qoqTotalPct === null
      ? "default"
      : macro.qoqTotalPct > 0
        ? "positive"
        : macro.qoqTotalPct < 0
          ? "negative"
          : "default";

  const LEFT_COL_W = 204;
  const LEFT_GAP = 16;
  const RIGHT_GAP = 22;
  const RIGHT_COL_W = 200;
  const BAR_AREA_W =
    CONTENT_INNER_WIDTH - LEFT_COL_W - LEFT_GAP - RIGHT_GAP - RIGHT_COL_W;

  return (
    <SocialChartFrame
      kicker={`Q${quarter} ${year} (${monthsShortLabel}) · Party leaderboard`}
      headline={headline}
      subtitle={subtitle}
      gradientColors={report.gradientColors}
      stats={[
        {
          label: "Total accepted",
          value: formatCompactGBP(macro.totalSum),
          tone: "accent",
        },
        {
          label: "Private",
          value: formatCompactGBP(macro.privateSum),
        },
        {
          label: `vs Q${macro.prevQuarter.quarter}`,
          value:
            macro.hasPrevQuarter && macro.qoqTotalPct !== null
              ? formatSignedPct(macro.qoqTotalPct)
              : "N/A",
          tone: qoqTone,
        },
      ]}
      footerMeta={footerMeta}
      extraNotes={[`accepted Q${quarter} ${year}`, "sorted by total reported"]}
      deepLinkPath={report.deepLinkPath}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          flex: 1,
        }}
      >
        {/* Legend & Right Column Subheaders */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "10px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
            <MultiColorSwatch
              colors={leaderboard.rows.slice(0, 3).map((r) => r.color)}
              label="Private donations (party color)"
            />
            <LegendSwatch
              color={THEME.publicFundFill}
              label="Public funds (Short Money / grants)"
            />
          </div>
          <div
            style={{
              display: "flex",
              width: `${RIGHT_COL_W}px`,
              justifyContent: "space-between",
              fontSize: "12px",
              fontWeight: 600,
              color: THEME.textMuted,
            }}
          >
            <div style={{ display: "flex" }}>Total</div>
            <div style={{ display: "flex" }}>
              vs Q{macro.prevQuarter.quarter} {macro.prevQuarter.year}
            </div>
          </div>
        </div>

        {/* Rows + Vertical Gridlines */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            flex: 1,
            position: "relative",
            justifyContent: "space-between",
          }}
        >
          {/* Vertical Gridlines with strong £0 baseline */}
          <div
            style={{
              display: "flex",
              position: "absolute",
              top: 0,
              bottom: 0,
              left: `${LEFT_COL_W + LEFT_GAP}px`,
              width: `${BAR_AREA_W}px`,
            }}
          >
            {ticks.map((tick) => {
              const leftPx = (tick / niceMax) * BAR_AREA_W;
              return (
                <div
                  key={tick}
                  style={{
                    display: "flex",
                    position: "absolute",
                    top: 0,
                    bottom: 0,
                    left: `${leftPx}px`,
                    width: "1px",
                    backgroundColor:
                      tick === 0 ? THEME.borderStrong : THEME.rowDivider,
                  }}
                />
              );
            })}
          </div>

          {allRows.map((row) => {
            const privateW = Math.max(
              row.privateSum > 0 ? 3 : 0,
              (row.privateSum / niceMax) * BAR_AREA_W,
            );
            const publicW = Math.max(
              row.publicSum > 0 ? 3 : 0,
              (row.publicSum / niceMax) * BAR_AREA_W,
            );

            return (
              <div
                key={row.partyId}
                style={{
                  display: "flex",
                  alignItems: "center",
                  flex: 1,
                  borderTop: row.isOther
                    ? `1px dashed ${THEME.borderStrong}`
                    : "none",
                  paddingTop: row.isOther ? "4px" : "0px",
                }}
              >
                {/* Left Party Label */}
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    width: `${LEFT_COL_W}px`,
                    marginRight: `${LEFT_GAP}px`,
                    flexShrink: 0,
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
                        width: "10px",
                        height: "10px",
                        borderRadius: "999px",
                        backgroundColor: row.color,
                        ...lightColorBorderStyle(row.color),
                        flexShrink: 0,
                      }}
                    />
                    <div
                      style={{
                        display: "flex",
                        fontSize: "15px",
                        fontWeight: 600,
                        color: row.isOther
                          ? THEME.textSecondary
                          : THEME.textPrimary,
                      }}
                    >
                      {row.name.length > 22 && row.abbr !== row.name
                        ? row.abbr
                        : truncate(row.name, 24)}
                    </div>
                  </div>
                  <div
                    style={{
                      display: "flex",
                      fontSize: "11.5px",
                      fontWeight: 400,
                      color: THEME.textMuted,
                      paddingLeft: "18px",
                      marginTop: "1px",
                    }}
                  >
                    {formatCount(row.totalCount)}{" "}
                    {row.totalCount === 1 ? "gift" : "gifts"}
                    {row.privateCount > 0
                      ? ` · avg ${formatCompactGBP(row.avgPrivateDonation)}`
                      : ""}
                  </div>
                </div>

                {/* Stacked Bar Track matching stacked-party-line.tsx (gap: 2px, rounded-xs per segment) */}
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    width: `${BAR_AREA_W}px`,
                    height: "20px",
                    gap: "2px",
                    position: "relative",
                  }}
                >
                  {privateW > 0 ? (
                    <div
                      style={{
                        display: "flex",
                        width: `${privateW}px`,
                        height: "18px",
                        backgroundColor: row.color,
                        borderRadius: "2px",
                        ...lightColorBorderStyle(row.color),
                      }}
                    />
                  ) : null}
                  {publicW > 0 ? (
                    <div
                      style={{
                        display: "flex",
                        width: `${publicW}px`,
                        height: "18px",
                        backgroundColor: THEME.publicFundFill,
                        borderRadius: "2px",
                      }}
                    />
                  ) : null}
                </div>

                {/* Right Values + Clean Typographic QoQ Delta */}
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    width: `${RIGHT_COL_W}px`,
                    marginLeft: `${RIGHT_GAP}px`,
                    flexShrink: 0,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        fontSize: "15px",
                        fontWeight: 600,
                        color: THEME.textPrimary,
                      }}
                    >
                      {formatCompactGBP(row.totalSum)}
                    </div>
                    {row.publicSum > 0 ? (
                      <div
                        style={{
                          display: "flex",
                          fontSize: "11px",
                          fontWeight: 400,
                          color: THEME.textMuted,
                        }}
                      >
                        incl. {formatCompactGBP(row.publicSum)} public
                      </div>
                    ) : null}
                  </div>
                  <QoqDeltaText pct={row.qoqPct} />
                </div>
              </div>
            );
          })}
        </div>

        {/* X Axis Tick Labels */}
        <div
          style={{
            display: "flex",
            marginLeft: `${LEFT_COL_W + LEFT_GAP}px`,
            width: `${BAR_AREA_W}px`,
            height: "22px",
            position: "relative",
            marginTop: "6px",
            borderTop: `1px solid ${THEME.border}`,
          }}
        >
          {ticks.map((tick, idx) => {
            const leftPx = (tick / niceMax) * BAR_AREA_W;
            const isLast = idx === ticks.length - 1;
            return (
              <div
                key={tick}
                style={{
                  display: "flex",
                  position: "absolute",
                  top: "5px",
                  left: isLast ? `${leftPx - 32}px` : `${leftPx - 10}px`,
                  fontSize: "11px",
                  fontWeight: 500,
                  color: THEME.textMuted,
                }}
              >
                {tick === 0 ? "£0" : formatCompactGBP(tick)}
              </div>
            );
          })}
        </div>
      </div>
    </SocialChartFrame>
  );
};

// =============================================================================
// Card 2: 8-Quarter Private Fundraising Trajectory (Direct-Labeled Multi-Line)
// =============================================================================
const resolveVerticalCollisions = (
  items: { id: string; rawY: number }[],
  minY: number,
  maxY: number,
  minGap: number,
): Map<string, number> => {
  const sorted = [...items].toSorted((a, b) => a.rawY - b.rawY);
  const positions = sorted.map((item) => ({
    id: item.id,
    y: Math.max(minY, Math.min(maxY, item.rawY)),
  }));

  for (let i = 1; i < positions.length; i++) {
    const prev = positions[i - 1]!;
    const curr = positions[i]!;
    if (curr.y - prev.y < minGap) {
      curr.y = prev.y + minGap;
    }
  }

  if (positions.length > 0 && positions[positions.length - 1]!.y > maxY) {
    positions[positions.length - 1]!.y = maxY;
    for (let i = positions.length - 2; i >= 0; i--) {
      const curr = positions[i]!;
      const next = positions[i + 1]!;
      if (next.y - curr.y < minGap) {
        curr.y = next.y - minGap;
      }
    }
  }

  return new Map(positions.map((p) => [p.id, p.y]));
};

export const QuarterlyTrajectoryCard = ({
  report,
}: {
  report: UkQuarterReport;
}) => {
  const { year, quarter, macro, trajectory, footerMeta } = report;
  const gainer = trajectory.biggestQoQGainer;
  const decliner = trajectory.biggestQoQDecliner;

  let headline = `Eight-quarter private fundraising trends through Q${quarter} ${year}`;
  if (gainer && decliner) {
    headline = `${gainer.abbr} gained ${formatSignedDelta(gainer.qoqDelta)} while ${decliner.abbr} fell ${formatCompactGBP(Math.abs(decliner.qoqDelta))} in Q${quarter}`;
  } else if (gainer) {
    headline = `${gainer.name} posted the largest private jump (${formatSignedDelta(gainer.qoqDelta)}) in Q${quarter}`;
  }

  const yoyClause =
    macro.hasPrevYearQuarter && macro.yoyPrivatePct !== null
      ? ` (${formatSignedPct(macro.yoyPrivatePct)} YoY)`
      : "";
  const histClause = macro.historicalPrivateNote
    ? `, the ${macro.historicalPrivateNote}`
    : "";
  const seriesCount = trajectory.series.length;
  const allDeclined =
    seriesCount > 0 && trajectory.series.every((s) => s.qoqDelta < 0);
  const allGained =
    seriesCount > 0 && trajectory.series.every((s) => s.qoqDelta > 0);
  const hasPositiveHeadlineContext =
    Boolean(histClause) ||
    (macro.hasPrevYearQuarter && (macro.yoyPrivatePct ?? 0) > 0);
  const trendClause = allDeclined
    ? `${hasPositiveHeadlineContext ? ", even as" : ", as"} all ${seriesCount} major parties fell from Q${macro.prevQuarter.quarter}`
    : allGained
      ? `, as all ${seriesCount} major parties rose from Q${macro.prevQuarter.quarter}`
      : macro.qoqPrivateDelta >= 0 && gainer
        ? `, led up in Q${quarter} by ${gainer.abbr} (${formatSignedDelta(gainer.qoqDelta)})`
        : macro.qoqPrivateDelta < 0 && decliner
          ? `, led down in Q${quarter} by ${decliner.abbr} (${formatSignedDelta(decliner.qoqDelta)})`
          : "";
  const subtitle = `Private giving reached ${formatCompactGBP(macro.privateSum)}${yoyClause}${histClause}${trendClause}.`;

  const yoyTone =
    macro.yoyPrivatePct === null
      ? "default"
      : macro.yoyPrivatePct > 0
        ? "positive"
        : macro.yoyPrivatePct < 0
          ? "negative"
          : "default";

  const { niceMax, ticks } = niceAxisTicks(trajectory.maxValue, 4);

  const Y_AXIS_W = 54;
  const PLOT_W = 790;
  const CONNECTOR_W = 24;
  const PLOT_H = 340;
  const PAD_TOP = 28;
  const PAD_BOTTOM = 12;
  const INNER_H = PLOT_H - PAD_TOP - PAD_BOTTOM;
  const xCount = Math.max(trajectory.quarters.length, 2);
  const xStep = (PLOT_W - 24) / (xCount - 1);
  const xAt = (idx: number) => 12 + idx * xStep;
  const yAt = (val: number) => PAD_TOP + INNER_H * (1 - val / niceMax);

  const rawEndYs = trajectory.series.map((s) => ({
    id: s.partyId,
    rawY: yAt(s.latestPrivateSum),
  }));
  const resolvedEndYMap = resolveVerticalCollisions(
    rawEndYs,
    PAD_TOP,
    PLOT_H - 18,
    36,
  );

  let peakPoint: {
    abbr: string;
    color: string;
    value: number;
    idx: number;
    shortLabel: string;
  } | null = null;
  const lastIdx = xCount - 1;
  const latestMax = Math.max(
    ...trajectory.series.map((s) => s.latestPrivateSum),
    0,
  );
  for (const s of trajectory.series) {
    for (let idx = 0; idx < s.points.length - 1; idx++) {
      const pt = s.points[idx]!;
      if (!peakPoint || pt.privateSum > peakPoint.value) {
        peakPoint = {
          abbr: s.abbr,
          color: s.color,
          value: pt.privateSum,
          idx,
          shortLabel: pt.shortLabel,
        };
      }
    }
  }
  const showPeakCallout =
    peakPoint !== null &&
    peakPoint.value > 0 &&
    peakPoint.value > latestMax &&
    peakPoint.idx < lastIdx;

  const lastX = xAt(xCount - 1);
  const baselineY = yAt(0);

  return (
    <SocialChartFrame
      kicker={`Q${quarter} ${year} · 8-quarter private trajectory`}
      headline={headline}
      subtitle={subtitle}
      gradientColors={report.gradientColors}
      stats={[
        {
          label: "Private Q total",
          value: formatCompactGBP(macro.privateSum),
          tone: "accent",
        },
        {
          label: `Private vs Q${quarter} '${String(year - 1).slice(-2)}`,
          value:
            macro.hasPrevYearQuarter && macro.yoyPrivatePct !== null
              ? formatSignedPct(macro.yoyPrivatePct)
              : "N/A",
          tone: yoyTone,
        },
      ]}
      footerMeta={footerMeta}
      extraNotes={["private donations only (excludes public funds)"]}
      deepLinkPath={report.deepLinkPath}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          flex: 1,
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "flex-end",
            alignItems: "center",
            marginBottom: "6px",
          }}
        >
          <div
            style={{
              display: "flex",
              fontSize: "12px",
              fontWeight: 400,
              color: THEME.textMuted,
            }}
          >
            Labels show Q{quarter} {year} private total &amp; QoQ change
          </div>
        </div>

        {/* Plot Area */}
        <div
          style={{
            display: "flex",
            height: `${PLOT_H}px`,
            marginTop: "4px",
            position: "relative",
          }}
        >
          {/* Left Y-Axis Labels */}
          <div
            style={{
              display: "flex",
              width: `${Y_AXIS_W}px`,
              height: `${PLOT_H}px`,
              position: "relative",
              flexShrink: 0,
            }}
          >
            {ticks.map((tick) => {
              const y = yAt(tick);
              return (
                <div
                  key={tick}
                  style={{
                    display: "flex",
                    position: "absolute",
                    top: `${y - 8}px`,
                    right: "10px",
                    fontSize: "11.5px",
                    fontWeight: tick === 0 ? 600 : 500,
                    color: tick === 0 ? THEME.textSecondary : THEME.textMuted,
                  }}
                >
                  {tick === 0 ? "£0" : formatCompactGBP(tick)}
                </div>
              );
            })}
          </div>

          {/* Inline SVG Plot + Connectors */}
          <div
            style={{
              display: "flex",
              width: `${PLOT_W + CONNECTOR_W}px`,
              height: `${PLOT_H}px`,
              position: "relative",
              flexShrink: 0,
            }}
          >
            <svg
              width={PLOT_W + CONNECTOR_W}
              height={PLOT_H}
              viewBox={`0 0 ${PLOT_W + CONNECTOR_W} ${PLOT_H}`}
            >
              {/* Horizontal gridlines with clean £0 baseline */}
              {ticks.map((tick) => {
                const y = yAt(tick);
                return (
                  <line
                    key={tick}
                    x1={0}
                    y1={y}
                    x2={PLOT_W}
                    y2={y}
                    stroke={tick === 0 ? "#71717A" : THEME.border}
                    strokeWidth={tick === 0 ? 1.25 : 1}
                    strokeDasharray={tick === 0 ? undefined : "2 3"}
                  />
                );
              })}

              {/* Small x-axis tick marks anchored to £0 baseline */}
              {trajectory.quarters.map((q, idx) => (
                <line
                  key={q.key}
                  x1={xAt(idx)}
                  y1={baselineY}
                  x2={xAt(idx)}
                  y2={baselineY + 5}
                  stroke={THEME.axisBaseline}
                  strokeWidth={1.2}
                />
              ))}

              {/* Subtle dashed reference line for the current quarter */}
              <line
                x1={lastX}
                y1={PAD_TOP - 6}
                x2={lastX}
                y2={baselineY}
                stroke="#A1A1AA"
                strokeWidth={1.2}
                strokeDasharray="3 3"
              />

              {/* Series polylines + quarter dots + final endpoint */}
              {trajectory.series.map((series) => {
                const pointsAttr = series.points
                  .map((p, idx) => `${xAt(idx)},${yAt(p.privateSum)}`)
                  .join(" ");
                const endY = yAt(series.latestPrivateSum);
                const resolvedY = resolvedEndYMap.get(series.partyId) ?? endY;

                return (
                  <g key={series.partyId}>
                    <polyline
                      fill="none"
                      stroke={series.color}
                      strokeWidth={2.75}
                      strokeLinejoin="round"
                      strokeLinecap="round"
                      points={pointsAttr}
                    />
                    {series.points.map((pt, idx) => {
                      const isLast = idx === series.points.length - 1;
                      return (
                        <circle
                          key={pt.key}
                          cx={xAt(idx)}
                          cy={yAt(pt.privateSum)}
                          r={isLast ? 5.5 : 3}
                          fill={series.color}
                          stroke="#FFFFFF"
                          strokeWidth={isLast ? 2 : 1.2}
                        />
                      );
                    })}
                    <line
                      x1={lastX + 6}
                      y1={endY}
                      x2={PLOT_W + CONNECTOR_W - 4}
                      y2={resolvedY}
                      stroke={THEME.borderStrong}
                      strokeWidth={1}
                    />
                  </g>
                );
              })}
            </svg>

            {showPeakCallout && peakPoint ? (
              <div
                style={{
                  display: "flex",
                  position: "absolute",
                  top: `${Math.max(2, yAt(peakPoint.value) - 28)}px`,
                  left: `${Math.max(8, Math.min(PLOT_W - 190, xAt(peakPoint.idx) - 72))}px`,
                  alignItems: "center",
                  gap: "5px",
                  padding: "2px 8px",
                  borderRadius: "4px",
                  backgroundColor: "rgba(255, 255, 255, 0.94)",
                  border: `1px solid ${THEME.border}`,
                  fontSize: "11px",
                  fontWeight: 500,
                  color: THEME.textSecondary,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    width: "6px",
                    height: "6px",
                    borderRadius: "999px",
                    backgroundColor: peakPoint.color,
                    ...lightColorBorderStyle(peakPoint.color),
                  }}
                />
                <div style={{ display: "flex" }}>
                  {peakPoint.abbr} peak: {formatCompactGBP(peakPoint.value)} (
                  {peakPoint.shortLabel})
                </div>
              </div>
            ) : null}
          </div>

          {/* FT-Style Color-Matched Direct End-of-Line Labels */}
          <div
            style={{
              display: "flex",
              flex: 1,
              height: `${PLOT_H}px`,
              position: "relative",
            }}
          >
            {trajectory.series.map((series) => {
              const resolvedY =
                resolvedEndYMap.get(series.partyId) ??
                yAt(series.latestPrivateSum);
              const qoqStr =
                series.qoqPct !== null ? formatSignedPct(series.qoqPct) : "New";
              const isPos = (series.qoqPct ?? 0) > 0;
              const isNeg = (series.qoqPct ?? 0) < 0;

              return (
                <div
                  key={series.partyId}
                  style={{
                    display: "flex",
                    position: "absolute",
                    top: `${resolvedY - 12}px`,
                    left: "6px",
                    right: "0px",
                    alignItems: "center",
                    justifyContent: "space-between",
                    height: "24px",
                  }}
                >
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
                        width: "9px",
                        height: "9px",
                        borderRadius: "999px",
                        backgroundColor: series.color,
                        ...lightColorBorderStyle(series.color),
                        flexShrink: 0,
                      }}
                    />
                    <div
                      style={{
                        display: "flex",
                        fontSize: "13.5px",
                        fontWeight: 600,
                        color: THEME.textPrimary,
                      }}
                    >
                      {truncate(series.abbr, 11)}
                    </div>
                  </div>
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
                        fontSize: "13.5px",
                        fontWeight: 600,
                        color: THEME.textPrimary,
                      }}
                    >
                      {formatCompactGBP(series.latestPrivateSum)}
                    </div>
                    <div
                      style={{
                        display: "flex",
                        fontSize: "12px",
                        fontWeight: 600,
                        minWidth: "40px",
                        justifyContent: "flex-end",
                        color: isPos
                          ? THEME.positiveText
                          : isNeg
                            ? THEME.negativeText
                            : THEME.neutralText,
                      }}
                    >
                      {qoqStr}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Bottom X-Axis Quarter Labels */}
        <div
          style={{
            display: "flex",
            marginLeft: `${Y_AXIS_W}px`,
            width: `${PLOT_W}px`,
            height: "26px",
            position: "relative",
            marginTop: "6px",
          }}
        >
          {trajectory.quarters.map((q, idx) => {
            const isLast = idx === trajectory.quarters.length - 1;
            const centerX = xAt(idx);
            return (
              <div
                key={q.key}
                style={{
                  display: "flex",
                  position: "absolute",
                  left: `${centerX - 30}px`,
                  width: "60px",
                  justifyContent: "center",
                  alignItems: "center",
                  color: isLast ? THEME.textPrimary : THEME.textMuted,
                  fontSize: "11.5px",
                  fontWeight: isLast ? 600 : 500,
                }}
              >
                {q.shortLabel}
              </div>
            );
          })}
        </div>
      </div>
    </SocialChartFrame>
  );
};

// =============================================================================
// Card 3 & Card 4: Funding Source Mix & Top Private Donors
// =============================================================================
const StackedEntityBar = ({
  buckets,
  total,
  height,
  minLabelPct = 13,
}: {
  buckets: EntityMixBuckets;
  total: number;
  height: number;
  minLabelPct?: number;
}) => {
  const safeTotal = Math.max(total, 1);
  const segments = (
    [
      ["individuals", buckets.individuals],
      ["companies", buckets.companies],
      ["tradeUnions", buckets.tradeUnions],
      ["publicFunds", buckets.publicFunds],
      ["other", buckets.other],
    ] as const
  ).filter(([, val]) => val > 0);

  return (
    <div
      style={{
        display: "flex",
        width: "100%",
        height: `${height}px`,
        gap: "2px",
      }}
    >
      {segments.map(([key, val]) => {
        const pct = (val / safeTotal) * 100;
        const pctLabel = Math.round(pct);
        return (
          <div
            key={key}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: `${pct}%`,
              height: "100%",
              backgroundColor: ENTITY_COLORS[key],
              borderRadius: "2px",
              color: ENTITY_TEXT_COLORS[key],
              fontSize: height >= 18 ? "11px" : "10px",
              fontWeight: 600,
            }}
          >
            {pct >= minLabelPct ? `${pctLabel}%` : ""}
          </div>
        );
      })}
    </div>
  );
};

// =============================================================================
// Card 4: Top Private Donors (Full-Width Aggregated Leaderboard)
// =============================================================================
export const TopDonorsFocusCard = ({ report }: { report: UkQuarterReport }) => {
  const { year, quarter, monthsShortLabel, macro, fundingMix, footerMeta } =
    report;
  const topDonor = fundingMix.topDonors[0];
  const top5SharePct = Math.round(fundingMix.top5ShareOfPrivate * 100);
  const remainingDonors = Math.max(
    0,
    fundingMix.uniquePrivateDonorCount - fundingMix.topDonors.length,
  );
  const remainingSum = Math.max(0, macro.privateSum - fundingMix.top5DonorsSum);

  const headline = topDonor
    ? `${topDonor.donorName} led Q${quarter} private giving (${formatCompactGBP(topDonor.amount)}); top 5 gave ${top5SharePct}%`
    : `Top private UK political donors in Q${quarter} ${year}`;

  const top5Count = fundingMix.topDonors.length;
  const top5GiftCount = sumBy(fundingMix.topDonors, (d) => d.donationCount);
  const allIndividuals =
    top5Count > 0 &&
    fundingMix.topDonors.every((d) => d.donorTypeLabel === "Individual");
  const donorGroupLabel = allIndividuals
    ? `${top5Count} individual donors`
    : `The top ${top5Count} donors`;
  const subtitle =
    top5Count > 0 && remainingDonors > 0
      ? `${donorGroupLabel} supplied ${formatCompactGBP(fundingMix.top5DonorsSum)} across ${formatCount(top5GiftCount)} gifts, while ${formatCount(remainingDonors)} other donors gave ${formatCompactGBP(remainingSum)}.`
      : `Private donors contributed ${formatCompactGBP(macro.privateSum)} across ${formatCount(macro.privateCount)} gifts in ${monthsShortLabel} ${year}.`;

  const maxDonorAmount = Math.max(
    ...fundingMix.topDonors.map((d) => d.amount),
    1,
  );
  const { niceMax, ticks } = niceAxisTicks(maxDonorAmount, 4);

  const LEFT_COL_W = 304;
  const LEFT_GAP = 16;
  const RIGHT_GAP = 22;
  const RIGHT_COL_W = 200;
  const BAR_AREA_W =
    CONTENT_INNER_WIDTH - LEFT_COL_W - LEFT_GAP - RIGHT_GAP - RIGHT_COL_W;

  return (
    <SocialChartFrame
      kicker={`Q${quarter} ${year} (${monthsShortLabel}) · Top private donors`}
      headline={headline}
      subtitle={subtitle}
      gradientColors={report.gradientColors}
      stats={[
        {
          label: "Top 5 share",
          value: `${top5SharePct}%`,
          tone: "accent",
        },
        {
          label: "Top 5 total",
          value: formatCompactGBP(fundingMix.top5DonorsSum),
        },
        {
          label: "Unique donors",
          value: formatCount(fundingMix.uniquePrivateDonorCount),
        },
      ]}
      footerMeta={footerMeta}
      extraNotes={[
        `multiple Q${quarter} gifts summed per donor`,
        "excludes public funds",
      ]}
      deepLinkPath={report.deepLinkPath}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          flex: 1,
        }}
      >
        {/* Top bar above rows */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "10px",
          }}
        >
          <MultiColorSwatch
            colors={Array.from(
              new Set(fundingMix.topDonors.map((d) => d.partyColor)),
            ).slice(0, 3)}
            label="Bar color indicates primary recipient party"
          />
          <div
            style={{
              display: "flex",
              width: `${RIGHT_COL_W}px`,
              justifyContent: "space-between",
              fontSize: "12px",
              fontWeight: 600,
              color: THEME.textMuted,
            }}
          >
            <div style={{ display: "flex" }}>Total</div>
            <div style={{ display: "flex" }}>% of private</div>
          </div>
        </div>

        {/* Donor Rows + Vertical Gridlines */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            flex: 1,
            position: "relative",
            justifyContent: "space-between",
          }}
        >
          <div
            style={{
              display: "flex",
              position: "absolute",
              top: 0,
              bottom: 0,
              left: `${LEFT_COL_W + LEFT_GAP}px`,
              width: `${BAR_AREA_W}px`,
            }}
          >
            {ticks.map((tick) => {
              const leftPx = (tick / niceMax) * BAR_AREA_W;
              return (
                <div
                  key={tick}
                  style={{
                    display: "flex",
                    position: "absolute",
                    top: 0,
                    bottom: 0,
                    left: `${leftPx}px`,
                    width: "1px",
                    backgroundColor:
                      tick === 0 ? THEME.borderStrong : THEME.rowDivider,
                  }}
                />
              );
            })}
          </div>

          {fundingMix.topDonors.map((donor, idx) => {
            const barW = Math.max(4, (donor.amount / niceMax) * BAR_AREA_W);
            const partySharePct = Math.round(donor.shareOfPartyPrivate * 100);
            const rawUkPct =
              macro.privateSum > 0
                ? (donor.amount / macro.privateSum) * 100
                : 0;
            const ukShareStr =
              rawUkPct > 0 && Math.round(rawUkPct) < 1
                ? "<1%"
                : `${Math.round(rawUkPct)}%`;
            const giftLabel =
              donor.donationCount === 1
                ? "1 gift"
                : `${donor.donationCount} gifts`;

            return (
              <div
                key={donor.donorId}
                style={{
                  display: "flex",
                  alignItems: "center",
                  flex: 1,
                }}
              >
                {/* Left Donor Label */}
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    width: `${LEFT_COL_W}px`,
                    marginRight: `${LEFT_GAP}px`,
                    flexShrink: 0,
                    gap: "10px",
                  }}
                >
                  <SocialRankBadge rank={idx + 1} />
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      flex: 1,
                      minWidth: 0,
                    }}
                  >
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
                          fontSize: "14.5px",
                          fontWeight: 600,
                          color: THEME.textPrimary,
                        }}
                      >
                        {truncate(donor.donorName, donor.isFirstTime ? 19 : 24)}
                      </div>
                      {donor.isFirstTime ? (
                        <div
                          style={{
                            display: "flex",
                            color: THEME.positiveText,
                            fontSize: "11px",
                            fontWeight: 600,
                            flexShrink: 0,
                          }}
                        >
                          · First time
                        </div>
                      ) : null}
                    </div>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "6px",
                        marginTop: "2px",
                        fontSize: "11.5px",
                        fontWeight: 400,
                        color: THEME.textMuted,
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          width: "8px",
                          height: "8px",
                          borderRadius: "999px",
                          backgroundColor: donor.partyColor,
                          ...lightColorBorderStyle(donor.partyColor),
                          flexShrink: 0,
                        }}
                      />
                      <div style={{ display: "flex" }}>
                        {donor.isMultiParty
                          ? truncate(donor.partiesSummary, 18)
                          : truncate(donor.partyName, 18)}{" "}
                        · {giftLabel} · {donor.donorTypeLabel}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Single Shared-Scale Bar */}
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    width: `${BAR_AREA_W}px`,
                    height: "20px",
                    position: "relative",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      width: `${barW}px`,
                      height: "18px",
                      backgroundColor: donor.partyColor,
                      borderRadius: "2px",
                      ...lightColorBorderStyle(donor.partyColor),
                    }}
                  />
                </div>

                {/* Right Values */}
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    width: `${RIGHT_COL_W}px`,
                    marginLeft: `${RIGHT_GAP}px`,
                    flexShrink: 0,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        fontSize: "14.5px",
                        fontWeight: 600,
                        color: THEME.textPrimary,
                      }}
                    >
                      {formatExactGBP(donor.amount)}
                    </div>
                    <div
                      style={{
                        display: "flex",
                        fontSize: "11px",
                        fontWeight: 400,
                        color: THEME.textMuted,
                      }}
                    >
                      {partySharePct}% of {donor.partyAbbr} private
                    </div>
                  </div>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "flex-end",
                      fontSize: "13.5px",
                      fontWeight: 600,
                      color: THEME.textSecondary,
                      minWidth: "40px",
                    }}
                  >
                    {ukShareStr}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* X Axis Tick Labels */}
        <div
          style={{
            display: "flex",
            marginLeft: `${LEFT_COL_W + LEFT_GAP}px`,
            width: `${BAR_AREA_W}px`,
            height: "22px",
            position: "relative",
            marginTop: "6px",
            borderTop: `1px solid ${THEME.border}`,
          }}
        >
          {ticks.map((tick, idx) => {
            const leftPx = (tick / niceMax) * BAR_AREA_W;
            const isLast = idx === ticks.length - 1;
            return (
              <div
                key={tick}
                style={{
                  display: "flex",
                  position: "absolute",
                  top: "5px",
                  left: isLast ? `${leftPx - 32}px` : `${leftPx - 10}px`,
                  fontSize: "11px",
                  fontWeight: 500,
                  color: THEME.textMuted,
                }}
              >
                {tick === 0 ? "£0" : formatCompactGBP(tick)}
              </div>
            );
          })}
        </div>

        {/* Quiet Remaining Donors Line */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: `1px dashed ${THEME.borderStrong}`,
            marginTop: "6px",
            paddingTop: "8px",
            fontSize: "12.5px",
            fontWeight: 500,
            color: THEME.textSecondary,
          }}
        >
          <div style={{ display: "flex" }}>
            All other {formatCount(remainingDonors)} private donors
          </div>
          <div style={{ display: "flex" }}>
            {formatCompactGBP(remainingSum)} ({Math.max(0, 100 - top5SharePct)}%
            of UK private funding)
          </div>
        </div>
      </div>
    </SocialChartFrame>
  );
};

export const FundingMixFocusCard = ({
  report,
}: {
  report: UkQuarterReport;
}) => {
  const { year, quarter, monthsShortLabel, macro, fundingMix, footerMeta } =
    report;
  const safeTotal = Math.max(fundingMix.overallTotal, 1);
  const sharePct = (val: number) => Math.round((val / safeTotal) * 100);

  const indPct = sharePct(fundingMix.overallBuckets.individuals);
  const compPct = sharePct(fundingMix.overallBuckets.companies);
  const unionPct = sharePct(fundingMix.overallBuckets.tradeUnions);
  const pubPct = sharePct(fundingMix.overallBuckets.publicFunds);
  const otherPct = sharePct(fundingMix.overallBuckets.other);

  const privateSharePct =
    macro.totalSum > 0
      ? Math.round((macro.privateSum / macro.totalSum) * 100)
      : 0;

  const headline = `Individuals supplied ${indPct}% of UK party funding in Q${quarter} ${year} (${formatCompactGBP(fundingMix.overallBuckets.individuals)})`;

  const topIndParty = [...fundingMix.partyRows]
    .filter((r) => r.totalSum > 0)
    .toSorted(
      (a, b) =>
        b.buckets.individuals / b.totalSum - a.buckets.individuals / a.totalSum,
    )[0];
  const altFundedParties = fundingMix.partyRows
    .filter((r) => r.partyId !== topIndParty?.partyId && r.totalSum > 0)
    .map((r) => ({
      abbr: r.abbr,
      pubPct: Math.round((r.buckets.publicFunds / r.totalSum) * 100),
      unionPct: Math.round((r.buckets.tradeUnions / r.totalSum) * 100),
    }))
    .filter((x) => x.pubPct >= 15 || x.unionPct >= 10)
    .slice(0, 2);

  const topIndPct =
    topIndParty && topIndParty.totalSum > 0
      ? Math.round(
          (topIndParty.buckets.individuals / topIndParty.totalSum) * 100,
        )
      : 0;
  let subtitle = `Total reported funding reached ${formatCompactGBP(fundingMix.overallTotal)} across ${macro.partyCount} parties in ${monthsShortLabel} ${year}.`;
  if (topIndParty && topIndPct >= 50 && altFundedParties.length >= 2) {
    const p1 = altFundedParties[0]!;
    const p2 = altFundedParties[1]!;
    if (p1.pubPct >= 15 && p2.pubPct >= 15) {
      subtitle = `${topIndParty.abbr} relied mostly on individuals (${topIndPct}%), while public funds supplied ${p1.pubPct}% of ${p1.abbr} and ${p2.pubPct}% of ${p2.abbr} income.`;
    } else {
      const desc = (x: typeof p1) =>
        x.pubPct >= 15
          ? `${x.pubPct}% public funds at ${x.abbr}`
          : `${x.unionPct}% union funds at ${x.abbr}`;
      subtitle = `${topIndParty.abbr} relied mostly on individuals (${topIndPct}%), compared with ${desc(p1)} and ${desc(p2)}.`;
    }
  } else if (topIndParty && topIndPct >= 50 && altFundedParties.length === 1) {
    const p1 = altFundedParties[0]!;
    subtitle = `${topIndParty.abbr} drew ${topIndPct}% from individuals, while ${p1.pubPct >= 15 ? `public funds supplied ${p1.pubPct}%` : `unions supplied ${p1.unionPct}%`} at ${p1.abbr}.`;
  }

  const entityShareByKey: Record<keyof typeof ENTITY_COLORS, number> = {
    individuals: indPct,
    companies: compPct,
    tradeUnions: unionPct,
    publicFunds: pubPct,
    other: otherPct,
  };

  const LEFT_COL_W = 204;
  const LEFT_GAP = 16;
  const RIGHT_GAP = 22;
  const RIGHT_COL_W = 168;
  const BAR_AREA_W =
    CONTENT_INNER_WIDTH - LEFT_COL_W - LEFT_GAP - RIGHT_GAP - RIGHT_COL_W;
  const pctTicks = [0, 25, 50, 75, 100] as const;

  return (
    <SocialChartFrame
      kicker={`Q${quarter} ${year} (${monthsShortLabel}) · Funding source mix`}
      headline={headline}
      subtitle={subtitle}
      gradientColors={report.gradientColors}
      stats={[
        {
          label: "Private share",
          value: `${privateSharePct}%`,
          tone: "accent",
        },
        {
          label: "Public funds",
          value: `${pubPct}%`,
        },
        {
          label: "Total",
          value: formatCompactGBP(fundingMix.overallTotal),
        },
      ]}
      footerMeta={footerMeta}
      extraNotes={[`accepted Q${quarter} ${year}`, "includes public funds"]}
      deepLinkPath={report.deepLinkPath}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          flex: 1,
        }}
      >
        {/* Top Legend & Right Subheaders */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "12px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
            {(
              Object.keys(ENTITY_COLORS) as Array<keyof typeof ENTITY_COLORS>
            ).map((key) => (
              <LegendSwatch
                key={key}
                color={ENTITY_COLORS[key]}
                label={`${ENTITY_LABELS[key]} ${entityShareByKey[key]}%`}
              />
            ))}
          </div>
          <div
            style={{
              display: "flex",
              width: `${RIGHT_COL_W}px`,
              justifyContent: "space-between",
              fontSize: "12px",
              fontWeight: 600,
              color: THEME.textMuted,
            }}
          >
            <div style={{ display: "flex" }}>Total</div>
            <div style={{ display: "flex" }}>Private</div>
          </div>
        </div>

        {/* Rows + Vertical Percentage Gridlines */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            flex: 1,
            position: "relative",
            justifyContent: "space-between",
          }}
        >
          <div
            style={{
              display: "flex",
              position: "absolute",
              top: 0,
              bottom: 0,
              left: `${LEFT_COL_W + LEFT_GAP}px`,
              width: `${BAR_AREA_W}px`,
            }}
          >
            {pctTicks.map((tick) => {
              const leftPx = (tick / 100) * BAR_AREA_W;
              return (
                <div
                  key={tick}
                  style={{
                    display: "flex",
                    position: "absolute",
                    top: 0,
                    bottom: 0,
                    left: `${leftPx}px`,
                    width: "1px",
                    backgroundColor:
                      tick === 0 ? THEME.borderStrong : THEME.rowDivider,
                  }}
                />
              );
            })}
          </div>

          {/* Row 0: All UK Parties Summary */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              paddingBottom: "10px",
              marginBottom: "4px",
              borderBottom: `1px solid ${THEME.borderStrong}`,
              flex: 1,
            }}
          >
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                width: `${LEFT_COL_W}px`,
                marginRight: `${LEFT_GAP}px`,
                flexShrink: 0,
              }}
            >
              <div
                style={{
                  display: "flex",
                  fontSize: "14.5px",
                  fontWeight: 600,
                  color: THEME.textPrimary,
                }}
              >
                All UK parties
              </div>
              <div
                style={{
                  display: "flex",
                  fontSize: "11.5px",
                  fontWeight: 400,
                  color: THEME.textMuted,
                  marginTop: "1px",
                }}
              >
                {macro.partyCount} parties · {formatCount(macro.totalCount)}{" "}
                gifts
              </div>
            </div>

            <div
              style={{
                display: "flex",
                width: `${BAR_AREA_W}px`,
                position: "relative",
              }}
            >
              <StackedEntityBar
                buckets={fundingMix.overallBuckets}
                total={fundingMix.overallTotal}
                height={18}
                minLabelPct={7}
              />
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                width: `${RIGHT_COL_W}px`,
                marginLeft: `${RIGHT_GAP}px`,
                flexShrink: 0,
              }}
            >
              <div
                style={{
                  display: "flex",
                  fontSize: "14.5px",
                  fontWeight: 600,
                  color: THEME.textPrimary,
                }}
              >
                {formatCompactGBP(fundingMix.overallTotal)}
              </div>
              <div
                style={{
                  display: "flex",
                  fontSize: "13.5px",
                  fontWeight: 600,
                  color: THEME.textSecondary,
                }}
              >
                {privateSharePct}%
              </div>
            </div>
          </div>

          {/* Rows 1-5: Top 5 Recipient Parties */}
          {fundingMix.partyRows.map((row) => {
            const partyPrivatePct =
              row.totalSum > 0
                ? Math.round(
                    ((row.totalSum - row.buckets.publicFunds) / row.totalSum) *
                      100,
                  )
                : 0;
            return (
              <div
                key={row.partyId}
                style={{
                  display: "flex",
                  alignItems: "center",
                  flex: 1,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    width: `${LEFT_COL_W}px`,
                    marginRight: `${LEFT_GAP}px`,
                    flexShrink: 0,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      width: "10px",
                      height: "10px",
                      borderRadius: "999px",
                      backgroundColor: row.color,
                      ...lightColorBorderStyle(row.color),
                      flexShrink: 0,
                    }}
                  />
                  <div
                    style={{
                      display: "flex",
                      fontSize: "14.5px",
                      fontWeight: 600,
                      color: THEME.textPrimary,
                    }}
                  >
                    {row.name.length > 22 && row.abbr !== row.name
                      ? row.abbr
                      : truncate(row.name, 24)}
                  </div>
                </div>

                <div
                  style={{
                    display: "flex",
                    width: `${BAR_AREA_W}px`,
                    position: "relative",
                  }}
                >
                  <StackedEntityBar
                    buckets={row.buckets}
                    total={row.totalSum}
                    height={18}
                    minLabelPct={7}
                  />
                </div>

                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    width: `${RIGHT_COL_W}px`,
                    marginLeft: `${RIGHT_GAP}px`,
                    flexShrink: 0,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      fontSize: "14.5px",
                      fontWeight: 600,
                      color: THEME.textPrimary,
                    }}
                  >
                    {formatCompactGBP(row.totalSum)}
                  </div>
                  <div
                    style={{
                      display: "flex",
                      fontSize: "13.5px",
                      fontWeight: 600,
                      color: THEME.textSecondary,
                    }}
                  >
                    {partyPrivatePct}%
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Bottom 0% to 100% Axis Ticks */}
        <div
          style={{
            display: "flex",
            marginLeft: `${LEFT_COL_W + LEFT_GAP}px`,
            width: `${BAR_AREA_W}px`,
            height: "22px",
            position: "relative",
            marginTop: "6px",
            borderTop: `1px solid ${THEME.border}`,
          }}
        >
          {pctTicks.map((tick, idx) => {
            const leftPx = (tick / 100) * BAR_AREA_W;
            const isFirst = idx === 0;
            const isLast = idx === pctTicks.length - 1;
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
                      ? `${leftPx - 32}px`
                      : `${leftPx - 12}px`,
                  fontSize: "11px",
                  fontWeight: 500,
                  color: THEME.textMuted,
                }}
              >
                {tick}%
              </div>
            );
          })}
        </div>
      </div>
    </SocialChartFrame>
  );
};

// =============================================================================
// Card 5: Donor Concentration & Policy Interest Sectors
// =============================================================================
export const ConcentrationAndSectorsCard = ({
  report,
}: {
  report: UkQuarterReport;
}) => {
  const { year, quarter, concentrationAndSectors, footerMeta } = report;
  const { concentrationRows, highestConcentrationParty, sectors } =
    concentrationAndSectors;

  const topTag = sectors.topTags[0];
  const mappedPct = Math.round(sectors.mappedShare * 100);
  const highestTop1Pct = highestConcentrationParty
    ? Math.round(highestConcentrationParty.top1Share * 100)
    : 0;

  let headline = `Private donor concentration and sector exposure in Q${quarter} ${year}`;
  if (highestConcentrationParty && topTag) {
    headline = `One donor gave ${highestTop1Pct}% of ${highestConcentrationParty.abbr}'s private funds; ${topTag.label} led`;
  } else if (highestConcentrationParty) {
    headline = `${highestConcentrationParty.name} received ${highestTop1Pct}% of private funds from one donor`;
  }

  const otherMultiDonorMaxPct = concentrationRows
    .filter(
      (r) =>
        r.partyId !== highestConcentrationParty?.partyId && r.uniqueDonors > 1,
    )
    .reduce((max, r) => Math.max(max, Math.round(r.top1Share * 100)), 0);
  const subtitle =
    highestConcentrationParty && otherMultiDonorMaxPct > 0
      ? `Across other multi-donor parties shown, no donor exceeded ${otherMultiDonorMaxPct}% of private funds; mapped sectors cover ${mappedPct}% of private giving.`
      : `Mapped policy-interest sectors account for ${mappedPct}% of Q${quarter} private giving (${formatCompactGBP(sectors.mappedAmount)}) across ${formatCount(sectors.mappedDonorsCount)} donors.`;
  const maxTagAmount = Math.max(
    ...sectors.topTags.map((t) => t.totalExposureAmount),
    1,
  );

  return (
    <SocialChartFrame
      kicker={`Q${quarter} ${year} · Donor concentration & sectors`}
      headline={headline}
      subtitle={subtitle}
      gradientColors={report.gradientColors}
      stats={[
        {
          label: "Highest top-1",
          value: highestConcentrationParty
            ? `${highestTop1Pct}% (${highestConcentrationParty.abbr})`
            : "N/A",
          tone: "accent",
        },
        {
          label: "Mapped sectors",
          value: `${mappedPct}% of private`,
        },
      ]}
      footerMeta={footerMeta}
      extraNotes={[
        "AI-assisted categorization",
        `${mappedPct}% of Q${quarter} private funding mapped`,
      ]}
      deepLinkPath={report.deepLinkPath}
    >
      <div
        style={{
          display: "flex",
          flex: 1,
        }}
      >
        {/* Left Column: Private Donor Concentration */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            flex: 1,
            paddingRight: "34px",
            borderRight: `1px solid ${THEME.border}`,
          }}
        >
          <div
            style={{
              display: "flex",
              fontSize: "15px",
              fontWeight: 600,
              color: THEME.textPrimary,
              marginBottom: "8px",
            }}
          >
            Private donor concentration (top 5 parties)
          </div>

          <div
            style={{
              display: "flex",
              gap: "16px",
              marginBottom: "14px",
            }}
          >
            <LegendSwatch color="#52525B" label="Top 1 donor" />
            <LegendSwatch color="#A1A1AA" label="Donors #2-3" />
            <LegendSwatch color="#E2E8F0" label="All other donors" />
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              flex: 1,
              justifyContent: "space-between",
            }}
          >
            {concentrationRows.map((row) => {
              const p1 = Math.round(row.top1Share * 100);
              const w1 = row.top1Share * 100;
              const w2 = row.top2To3Share * 100;
              const w3 = row.restShare * 100;

              return (
                <div
                  key={row.partyId}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      marginBottom: "4px",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "7px",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          width: "8px",
                          height: "8px",
                          borderRadius: "999px",
                          backgroundColor: row.color,
                          ...lightColorBorderStyle(row.color),
                        }}
                      />
                      <div
                        style={{
                          display: "flex",
                          fontSize: "13.5px",
                          fontWeight: 600,
                          color: THEME.textPrimary,
                        }}
                      >
                        {truncate(row.name, 22)}
                      </div>
                      <div
                        style={{
                          display: "flex",
                          fontSize: "11.5px",
                          fontWeight: 400,
                          color: THEME.textMuted,
                        }}
                      >
                        · {formatCount(row.uniqueDonors)}{" "}
                        {row.uniqueDonors === 1 ? "donor" : "donors"}
                      </div>
                    </div>

                    <div
                      style={{
                        display: "flex",
                        fontSize: "13px",
                        fontWeight: 600,
                        color: THEME.textPrimary,
                      }}
                    >
                      Top 1: {p1}%
                    </div>
                  </div>

                  {/* Concentration 100% bar matching stacked-party-line.tsx (gap: 2px, rounded-xs per segment) */}
                  <div
                    style={{
                      display: "flex",
                      width: "100%",
                      height: "15px",
                      gap: "2px",
                    }}
                  >
                    {w1 > 0 ? (
                      <div
                        style={{
                          display: "flex",
                          width: `${w1}%`,
                          height: "100%",
                          backgroundColor: row.color,
                          borderRadius: "2px",
                          ...lightColorBorderStyle(row.color),
                        }}
                      />
                    ) : null}
                    {w2 > 0 ? (
                      <div
                        style={{
                          display: "flex",
                          width: `${w2}%`,
                          height: "100%",
                          backgroundColor: hexWithAlpha(row.color, 0.38),
                          borderRadius: "2px",
                        }}
                      />
                    ) : null}
                    {w3 > 0 ? (
                      <div
                        style={{
                          display: "flex",
                          width: `${w3}%`,
                          height: "100%",
                          backgroundColor: "#E2E8F0",
                          borderRadius: "2px",
                        }}
                      />
                    ) : null}
                  </div>

                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      fontSize: "11.5px",
                      fontWeight: 400,
                      color: THEME.textMuted,
                      marginTop: "3px",
                    }}
                  >
                    <div style={{ display: "flex" }}>
                      Largest: {truncate(row.top1DonorName, 34)} (
                      {formatCompactGBP(row.top1Amount)})
                    </div>
                    <div style={{ display: "flex" }}>
                      Private: {formatCompactGBP(row.privateSum)}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Column: Mapped Policy Interest Sectors */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            flex: 1,
            paddingLeft: "34px",
          }}
        >
          <div
            style={{
              display: "flex",
              fontSize: "15px",
              fontWeight: 600,
              color: THEME.textPrimary,
              marginBottom: "4px",
            }}
          >
            Mapped policy interest sectors (private)
          </div>

          <div
            style={{
              display: "flex",
              fontSize: "12px",
              fontWeight: 500,
              color: THEME.textSecondary,
              marginBottom: "14px",
            }}
          >
            {mappedPct}% of private funding mapped ·{" "}
            {formatCompactGBP(sectors.mappedAmount)} across{" "}
            {formatCount(sectors.mappedDonorsCount)} donors
          </div>

          {sectors.topTags.length > 0 ? (
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                flex: 1,
                justifyContent: "space-between",
              }}
            >
              {sectors.topTags.map((tag, tagIdx) => {
                const barW = Math.max(
                  4,
                  (tag.totalExposureAmount / maxTagAmount) * 100,
                );
                const sharePct = Math.round(
                  tag.shareOfTotalPartyDonations * 100,
                );
                const barFill = tagIdx === 0 ? THEME.accent : "#7B8BB2";

                return (
                  <div
                    key={tag.tag}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        marginBottom: "4px",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          fontSize: "13px",
                          fontWeight: 600,
                          color: THEME.textPrimary,
                        }}
                      >
                        {truncate(tag.label, 30)}
                      </div>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "5px",
                          fontSize: "12.5px",
                          fontWeight: 600,
                          color: THEME.textPrimary,
                        }}
                      >
                        <div style={{ display: "flex" }}>
                          {formatCompactGBP(tag.totalExposureAmount)}
                        </div>
                        <div
                          style={{
                            display: "flex",
                            color: THEME.textMuted,
                            fontWeight: 400,
                          }}
                        >
                          ({sharePct}% · {tag.uniqueDonorsCount}{" "}
                          {tag.uniqueDonorsCount === 1 ? "donor" : "donors"})
                        </div>
                      </div>
                    </div>

                    <div
                      style={{
                        display: "flex",
                        width: "100%",
                        height: "10px",
                        borderRadius: "2px",
                        backgroundColor: THEME.rowDivider,
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          width: `${barW}%`,
                          height: "100%",
                          backgroundColor: barFill,
                          borderRadius: "2px",
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div
              style={{
                display: "flex",
                flex: 1,
                alignItems: "center",
                justifyContent: "center",
                color: THEME.textMuted,
                fontSize: "13px",
              }}
            >
              No curated policy-interest sector matches found in this quarter.
            </div>
          )}

          <div
            style={{
              display: "flex",
              fontSize: "11px",
              fontWeight: 400,
              color: THEME.textMuted,
              marginTop: "12px",
            }}
          >
            Includes core and partial donor attributions; multi-sector donors
            can appear in multiple rows.
          </div>
        </div>
      </div>
    </SocialChartFrame>
  );
};

export const getUkChartCards = (report: UkQuarterReport) => [
  {
    file: UK_SOCIAL_CHART_FILES.leaderboard,
    element: <PartyLeaderboardCard report={report} />,
  },
  {
    file: UK_SOCIAL_CHART_FILES.trajectory,
    element: <QuarterlyTrajectoryCard report={report} />,
  },
  {
    file: UK_SOCIAL_CHART_FILES.fundingMix,
    element: <FundingMixFocusCard report={report} />,
  },
  {
    file: UK_SOCIAL_CHART_FILES.topDonors,
    element: <TopDonorsFocusCard report={report} />,
  },
  {
    file: UK_SOCIAL_CHART_FILES.concentrationAndSectors,
    element: <ConcentrationAndSectorsCard report={report} />,
  },
];
