import type { FieldEngine, PlacedLabel } from "./_engine/engine";
import type { Ground } from "./_engine/layout";

import { plateBorder } from "./field-theme";
import { FIELD } from "./measure";

const HEADER = 140;
const FOOTER = 46;
const PADDING = 28;
const PIXEL_RATIO = 2;

export interface FieldImage {
  title: string;
  totalLabel: string;
  total: string;
  caption: string;
  footer: string;
  fileName: string;
  dark: boolean;
  /** Colors that no name on the field explains. */
  legend: readonly { name: string; sum: string; color: string }[];
  /** The covered part of the field, when the picture does not show it all. */
  covered: Ground | null;
  /** The text of a name on the field: two lines, and the color of a party. */
  describe: (label: PlacedLabel) => ImageLabel | null;
}

export interface ImageLabel {
  first: string;
  second?: string;
  color?: string;
}

const wrapText = (
  context: CanvasRenderingContext2D,
  text: string,
  width: number,
): string[] => {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    const longer = line ? `${line} ${word}` : word;
    if (line && context.measureText(longer).width > width) {
      lines.push(line);
      line = word;
    } else {
      line = longer;
    }
  }
  return [...lines, line];
};

const shorten = (
  context: CanvasRenderingContext2D,
  text: string,
  width: number,
): string => {
  if (context.measureText(text).width <= width) return text;
  let end = text.length;
  while (
    end > 1 &&
    context.measureText(`${text.slice(0, end)}…`).width > width
  ) {
    end--;
  }
  return `${text.slice(0, end).trimEnd()}…`;
};

const drawPole = (
  context: CanvasRenderingContext2D,
  { kind, x, y, stem, pole, lines }: PlacedLabel,
): void => {
  if (stem <= 0) return;
  const isTile = kind === "tile";
  const top = y + (isTile ? 15 + lines * 9 : 10);
  const width = isTile ? 2 : 1;
  context.fillStyle = isTile ? "#ffffff" : "#71717b";
  context.fillRect(x + pole - width / 2, top, width, stem + 2);
  if (!isTile) return;
  context.beginPath();
  context.arc(x + pole, top + stem, 3, 0, Math.PI * 2);
  context.fill();
};

/** One name on the field, as it looks on the page. */
const drawLabel = (
  context: CanvasRenderingContext2D,
  { kind, x, y, width: seen, lines }: PlacedLabel,
  { first, second = "", color = "" }: ImageLabel,
  dark: boolean,
  font: string,
): void => {
  const isTile = kind === "tile";
  const row = isTile ? 18 : 16;
  const height = (isTile ? 30 : 20) + lines * row;
  const size = isTile ? 13 : 12;
  const strong = `600 ${size}px ${font}`;
  const plain = `400 ${size}px ${font}`;
  context.textAlign = "left";
  const dot = color && !isTile ? 12 : 0;
  const space = isTile ? 24 : 8;
  // letters are not as wide on a canvas as on the page
  const width = seen + (isTile ? 0 : 6);
  // the sum of a party stands in the same line as its name
  const isOneLine = !isTile && lines === 0;
  context.font = plain;
  const rest = isOneLine && second ? ` ${second}` : "";
  const after = context.measureText(rest).width;
  context.font = strong;
  const top = shorten(context, first, width - space - dot - after);
  const nameWidth = context.measureText(top).width;
  const topWidth = nameWidth + dot + after;
  context.font = plain;
  const wrapped = wrapText(context, second, width - space);
  const rows = [
    ...wrapped.slice(0, Math.max(0, lines - 1)),
    ...(lines > 0 ? [wrapped.slice(lines - 1).join(" ")] : []),
  ].map((words) => shorten(context, words, width - space));

  context.beginPath();
  context.roundRect(x - width / 2, y - height / 2, width, height, 5);
  // donors have dark plates in both themes, so that they look unlike parties
  const isDark = isTile || dark;
  const alpha = isTile ? 1 : 0.92;
  context.fillStyle = isDark
    ? `rgb(24 24 27 / ${alpha})`
    : `rgb(255 255 255 / ${alpha})`;
  context.fill();
  context.strokeStyle = dark ? "#3f3f46" : "#e4e4e7";
  if (isTile) context.strokeStyle = plateBorder(color);
  context.lineWidth = isTile ? 2 : 1;
  context.stroke();
  context.fillStyle = isDark ? "#fafafa" : "#09090b";
  const start = x - topWidth / 2;
  const line = y - height / 2 + (isTile ? 20 : 14);
  context.font = strong;
  context.fillText(top, start + dot, line);
  context.font = plain;
  if (rest) context.fillText(rest, start + dot + nameWidth, line);
  rows.forEach((words, i) => {
    const left = x - context.measureText(words).width / 2;
    context.fillText(words, left, line + row + i * row);
  });
  if (dot === 0) return;
  context.fillStyle = color;
  context.beginPath();
  context.arc(start + 4, line - 4, 4, 0, Math.PI * 2);
  context.fill();
};

interface LegendEntry {
  name: string;
  sum: string;
  color: string;
  x: number;
  line: number;
}

/** Puts the parties side by side into as few lines as possible. */
const placeLegend = (
  context: CanvasRenderingContext2D,
  legend: FieldImage["legend"],
  width: number,
): LegendEntry[] => {
  let x = 0;
  let line = 0;
  return legend.map((entry) => {
    const own =
      14 + context.measureText(`${entry.name} ${entry.sum}`).width + 16;
    if (x > 0 && x + own - 16 > width) {
      x = 0;
      line++;
    }
    const placed = { ...entry, x, line };
    x += own;
    return placed;
  });
};

/** The whole field in a corner, with the part that the balls cover. */
const drawInset = (
  context: CanvasRenderingContext2D,
  { minX, minZ, maxX, maxZ }: Ground,
  right: number,
  bottom: number,
  dark: boolean,
): void => {
  const scale = 1.25;
  const { length, width, penaltyDepth, penaltyWidth, circle } = FIELD;
  context.save();
  context.translate(right - (length + 5) * scale, bottom - (width + 5) * scale);
  context.scale(scale, scale);
  context.beginPath();
  context.roundRect(-5, -5, length + 10, width + 10, 4);
  context.fillStyle = dark ? "#1f4634" : "#a5d6ae";
  context.fill();
  context.strokeStyle = dark ? "#a9cdb9" : "#ffffff";
  context.lineWidth = 0.8;
  context.stroke();
  context.beginPath();
  context.rect(0, 0, length, width);
  const top = (width - penaltyWidth) / 2;
  for (const x of [0, length - penaltyDepth]) {
    context.rect(x, top, penaltyDepth, penaltyWidth);
  }
  context.moveTo(length / 2, 0);
  context.lineTo(length / 2, width);
  context.moveTo(length / 2 + circle, width / 2);
  context.arc(length / 2, width / 2, circle, 0, Math.PI * 2);
  context.stroke();
  context.fillStyle = dark ? "#ffffff" : "#09090b";
  context.fillRect(minX, minZ, maxX - minX, maxZ - minZ);
  context.restore();
};

/** The field as a picture that explains itself: title, total and source. */
const drawImage = (
  engine: FieldEngine,
  image: FieldImage,
): HTMLCanvasElement | null => {
  const field = engine.capture(PIXEL_RATIO);
  if (!field) return null;
  const { width } = field;
  // no empty sky above the field and its names
  const sky = Math.min(field.height * 0.35, Math.max(0, field.top - PADDING));
  const height = field.height - sky;
  const font = getComputedStyle(document.body).fontFamily;
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d")!;
  const textWidth = width - PADDING * 2;

  context.font = `400 14px ${font}`;
  const wrapped = wrapText(context, image.caption, textWidth);
  // no line with one word only
  const isUneven = wrapped.length > 1 && !wrapped.at(-1)?.includes(" ");
  const caption = isUneven
    ? wrapText(context, image.caption, textWidth * 0.8)
    : wrapped;
  const footer = wrapText(context, image.footer, textWidth);
  context.font = `400 13px ${font}`;
  const legend = placeLegend(context, image.legend, textWidth);
  const legendTop = HEADER + (caption.length - 1) * 19 + 8;
  const legendLines =
    legend.length > 0 ? legend[legend.length - 1].line + 1 : 0;
  const top = legendTop - 8 + (legendLines > 0 ? legendLines * 20 + 10 : 0);
  const bottom = FOOTER + (footer.length - 1) * 17;

  canvas.width = width * PIXEL_RATIO;
  canvas.height = (top + height + bottom) * PIXEL_RATIO;
  context.scale(PIXEL_RATIO, PIXEL_RATIO);
  context.fillStyle = image.dark ? "#18181b" : "#ffffff";
  context.fillRect(0, 0, width, top + height + bottom);

  const ink = image.dark ? "#fafafa" : "#09090b";
  const muted = image.dark ? "#a1a1a1" : "#71717b";
  context.textBaseline = "alphabetic";
  context.fillStyle = ink;
  context.font = `600 16px ${font}`;
  context.fillText(image.title, PADDING, 36, textWidth);
  context.font = `600 34px ${font}`;
  context.fillText(image.total, PADDING, 94, textWidth);
  context.fillStyle = muted;
  context.font = `400 14px ${font}`;
  context.fillText(image.totalLabel, PADDING, 57, textWidth);
  caption.forEach((line, i) => context.fillText(line, PADDING, 119 + i * 19));
  context.font = `400 13px ${font}`;
  for (const { name, sum, color, x, line } of legend) {
    const y = legendTop + 6 + line * 20;
    context.fillStyle = color;
    context.beginPath();
    context.arc(PADDING + x + 4.5, y - 4.5, 4.5, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = ink;
    context.fillText(name, PADDING + x + 14, y);
    const after = context.measureText(`${name} `).width;
    context.fillStyle = muted;
    context.fillText(sum, PADDING + x + 14 + after, y);
  }

  context.save();
  context.beginPath();
  context.rect(0, top, width, height);
  context.clip();
  context.translate(0, top - (field.height - height));
  context.drawImage(field.canvas, 0, 0, width, field.height);
  if (field.half) {
    const [from, to] = field.half;
    context.strokeStyle = "#ffffff";
    context.lineWidth = 2;
    context.setLineDash([7, 5]);
    context.beginPath();
    context.moveTo(from.x, from.y);
    context.lineTo(to.x, to.y);
    context.stroke();
    context.setLineDash([]);
  }
  for (const label of field.labels) drawPole(context, label);
  // the biggest names come last, so that none covers them
  for (const label of field.labels.toReversed()) {
    const text = image.describe(label);
    if (text) drawLabel(context, label, text, image.dark, font);
  }
  context.restore();
  if (image.covered) {
    const right = width - PADDING;
    const bottomEdge = top + height - 16;
    drawInset(context, image.covered, right, bottomEdge, image.dark);
  }

  context.fillStyle = muted;
  context.textAlign = "left";
  context.font = `400 13px ${font}`;
  footer.forEach((line, i) =>
    context.fillText(line, PADDING, top + height + 28 + i * 17),
  );
  return canvas;
};

const download = (blob: Blob, fileName: string) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
};

/** Opens the share sheet on a phone, and downloads the picture elsewhere. */
export const saveImage = async (
  engine: FieldEngine,
  image: FieldImage,
): Promise<void> => {
  const canvas = drawImage(engine, image);
  if (!canvas) return;
  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, "image/png");
  });
  if (!blob) return;

  const file = new File([blob], image.fileName, { type: "image/png" });
  const isTouch = window.matchMedia("(pointer: coarse)").matches;
  if (isTouch && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], url: window.location.href });
      return;
    } catch (error) {
      // closing the share sheet is a choice, not a failure
      if (error instanceof DOMException && error.name === "AbortError") return;
    }
  }
  download(blob, image.fileName);
};
