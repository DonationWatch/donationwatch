// Color, text and axis helpers shared by the OG images (social-images) and
// the UK social media cards (social-media/uk).

import { RANDOM_COLOR_MARKER } from "../load-data/util";

const FALLBACK_PARTY_COLOR = "#64748B";

/** Parses `#rgb` or `#rrggbb`. Returns null for anything else. */
export const parseHexRgb = (hex: string): [number, number, number] | null => {
  const raw = hex.replace(/^#/, "");
  const clean =
    raw.length === 3
      ? `${raw[0]}${raw[0]}${raw[1]}${raw[1]}${raw[2]}${raw[2]}`
      : raw;
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
};

/** `rgba()` of a hex color. Returns the input unchanged if it is not hex. */
export const hexWithAlpha = (hex: string, alpha: number): string => {
  const rgb = parseHexRgb(hex);
  if (!rgb) return hex;
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`;
};

/** A party's color, or a neutral gray if it has none or a random one. */
export const resolvePartyColor = (partyColor?: string): string => {
  if (partyColor && partyColor.toUpperCase() !== RANDOM_COLOR_MARKER) {
    return partyColor;
  }
  return FALLBACK_PARTY_COLOR;
};

/** Axis ticks from 0 in steps of 1, 1.5, 2, 2.5, 5 or 10 times a power of 10. */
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

  // Remove floating-point noise such as 0.30000000000000004.
  const clean = (value: number) => parseFloat(value.toPrecision(12));
  const step = clean(niceNormalized * magnitude);
  const niceMax = clean(Math.ceil(maxValue / step) * step);
  const ticks: number[] = [];
  for (let i = 0; i * step <= niceMax + step * 0.001; i++) {
    ticks.push(clean(i * step));
  }
  return { niceMax, ticks };
};
