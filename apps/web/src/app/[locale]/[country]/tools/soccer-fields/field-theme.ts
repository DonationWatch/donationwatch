import type { FieldTheme } from "./_engine/renderer";

/** zinc-400: the "other parties" stand for no party of their own. */
export const OTHER_PARTIES_COLOR = "#9f9fa9";

export const fieldTheme = (dark: boolean): FieldTheme =>
  dark
    ? {
        stage: "#17171c",
        turf: "#1f4634",
        line: "#a9cdb9",
        pale: "#2c3d36",
        shade: "#04120c",
        dark,
      }
    : {
        stage: "#f3f5ff",
        turf: "#a5d6ae",
        line: "#ffffff",
        pale: "#e4ece6",
        shade: "#1d4a3c",
        dark,
      };

/** A bit lighter, so that dark colors stand out from the dark plates. */
export const plateBorder = (color: string): string =>
  `color-mix(in oklab, ${color}, white 25%)`;
