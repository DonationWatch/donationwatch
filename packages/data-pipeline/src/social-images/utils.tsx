import type { ImageLocale } from "@donationwatch/core/utils/locales";
import type { Messages, NamespaceKeys, NestedKeyOf } from "next-intl";
import type { JSX } from "react";
import type { SatoriOptions } from "satori";

import { Resvg } from "@resvg/resvg-js";
import { createTranslator } from "next-intl";
import fs from "node:fs/promises";
import path from "path";
import satori from "satori";
import { fileURLToPath } from "url";

import { WEB_MESSAGES_DIR } from "../paths";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FONTS_DIR = path.join(__dirname, "./fonts");

export const THUMBNAIL_SIZE = {
  width: 800,
  height: 418,
};

const FONT_SPECS = [
  { name: "NotoSans", file: "NotoSans-Regular.ttf", weight: 400 as const },
  { name: "NotoSans", file: "NotoSans-Medium.ttf", weight: 500 as const },
  { name: "NotoSans", file: "NotoSans-SemiBold.ttf", weight: 600 as const },
  {
    name: "NotoSansGeorgian",
    file: "NotoSansGeorgian-SemiBold.ttf",
    weight: 400 as const,
  },
  {
    name: "NotoSansGeorgian",
    file: "NotoSansGeorgian-SemiBold.ttf",
    weight: 600 as const,
  },
  {
    name: "NotoSansMath",
    file: "NotoSansMath-Regular.ttf",
    weight: 400 as const,
  },
];

const RESVG_FONT_FILES = Array.from(
  new Set(FONT_SPECS.map((spec) => path.join(FONTS_DIR, spec.file))),
);

let cachedFonts: SatoriOptions["fonts"] | null = null;

const loadOgFonts = async (): Promise<SatoriOptions["fonts"]> => {
  if (cachedFonts) return cachedFonts;
  cachedFonts = await Promise.all(
    FONT_SPECS.map(async (font) => ({
      name: font.name,
      data: await fs.readFile(path.join(FONTS_DIR, font.file)),
      style: "normal" as const,
      weight: font.weight,
    })),
  );
  return cachedFonts;
};

export function toImage(svg: string) {
  const resvg = new Resvg(svg, {
    fitTo: {
      mode: "width",
      value: THUMBNAIL_SIZE.width,
    },
    font: {
      fontFiles: RESVG_FONT_FILES,
      loadSystemFonts: false,
      defaultFontFamily: "NotoSans",
    },
  });
  const pngData = resvg.render();
  return pngData.asPng();
}

export async function renderOgImage(element: JSX.Element): Promise<Buffer> {
  const fonts = await loadOgFonts();
  const svg = await satori(element, {
    ...THUMBNAIL_SIZE,
    fonts,
  });
  return toImage(svg);
}

export type CreateTranslator = <
  NestedKey extends NamespaceKeys<Messages, NestedKeyOf<Messages>> = never,
>(
  namespace?: NestedKey,
) => ReturnType<typeof createTranslator<Messages, NestedKey>>;

export const createLocaleTranslator = async (
  locale: ImageLocale,
): Promise<CreateTranslator> => {
  const messages = JSON.parse(
    await fs.readFile(path.join(WEB_MESSAGES_DIR, `${locale}.json`), "utf8"),
  ) as Messages;

  return ((namespace?: string) =>
    createTranslator({
      locale,
      namespace: namespace as never,
      messages,
    })) as CreateTranslator;
};
