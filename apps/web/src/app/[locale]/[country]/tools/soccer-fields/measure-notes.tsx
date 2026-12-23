import type { CountryConfig } from "@donationwatch/core/types/country-config";
import type { MetadataLocale } from "@donationwatch/core/utils/locales";
import type { ReactNode } from "react";

import {
  formatCompactCountryCurrency,
  formatNumber,
  formatPercentFormat,
} from "@donationwatch/core/utils/formatter";
import { getTranslations } from "next-intl/server";

import { ArticleSection } from "@/components/layout/article";
import { ExternalTextLink } from "@/components/text-link";

import { BALLS_PER_FIELD, COIN_SHARE, FIELD, measureBall } from "./measure";

const LAW_URL = "https://www.theifab.com/laws/latest/the-ball/";
const FIELD_URL =
  "https://publications.fifa.com/en/football-stadiums-guidelines/technical-guideline/stadium-guidelines/pitch-dimensions-and-surrounding-areas";
const PACKING_URL = "https://arxiv.org/abs/2209.09873";

const linkTo = (href: string) => {
  const Link = (text: ReactNode) => (
    <ExternalTextLink href={href}>{text}</ExternalTextLink>
  );
  return Link;
};

/** How the money becomes balls and the balls become fields. */
export const MeasureNotes = async ({
  locale,
  country,
}: {
  /** Server text, so it has the numbers of the page language. */
  locale: MetadataLocale;
  country: CountryConfig;
}) => {
  const t = await getTranslations({
    locale,
    namespace: "soccer_fields.measure",
  });
  const { ballValue, coinValue } = measureBall(country);
  const format = (amount: number) =>
    formatCompactCountryCurrency(locale, amount, country);

  return (
    <ArticleSection id="sec-measure" title={t("title")}>
      <ul className="max-w-[54rem] list-disc space-y-2 pl-5">
        <li>
          {t.rich("ball", {
            coin: format(coinValue),
            ballValue: format(ballValue),
            share: formatPercentFormat(locale, COIN_SHARE),
            law: linkTo(LAW_URL),
            packing: linkTo(PACKING_URL),
          })}
        </li>
        <li>
          {t.rich("field", {
            length: formatNumber(locale, FIELD.length),
            width: formatNumber(locale, FIELD.width),
            balls: formatNumber(
              locale,
              Math.round(BALLS_PER_FIELD / 10_000) * 10_000,
            ),
            size: linkTo(FIELD_URL),
          })}
        </li>
        <li>{t("scope")}</li>
      </ul>
    </ArticleSection>
  );
};
