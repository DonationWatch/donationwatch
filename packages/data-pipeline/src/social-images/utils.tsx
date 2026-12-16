import type { ImageLocale } from "@donationwatch/core/utils/locales";
import type { Messages, NamespaceKeys, NestedKeyOf } from "next-intl";
import type { JSX } from "react";
import type { SatoriOptions } from "satori";

import { Resvg } from "@resvg/resvg-js";
import { createTranslator } from "next-intl";
import fs from "node:fs/promises";
import path from "path";
import satori from "satori";

import { WEB_MESSAGES_DIR } from "../paths";

const FONTS_DIR = path.join(import.meta.dirname, "./fonts");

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
  // Traditional Chinese, for Taiwan's party and donor names. 7 MB per weight,
  // so only the weight of the headline and the ranking rows is included
  {
    name: "NotoSansTC",
    file: "NotoSansTC-SemiBold.ttf",
    weight: 600 as const,
  },
];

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

export function toImage(svg: string): Buffer {
  const resvg = new Resvg(svg, {
    fitTo: {
      mode: "width",
      value: THUMBNAIL_SIZE.width,
    },
    font: {
      loadSystemFonts: false,
    },
  });
  const pngData = resvg.render();
  return pngData.asPng();
}

export async function renderOgSvg(element: JSX.Element): Promise<string> {
  const fonts = await loadOgFonts();
  return satori(element, {
    ...THUMBNAIL_SIZE,
    fonts,
  });
}

export async function renderOgImage(element: JSX.Element): Promise<Buffer> {
  return toImage(await renderOgSvg(element));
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
