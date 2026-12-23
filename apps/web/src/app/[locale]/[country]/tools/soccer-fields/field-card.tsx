"use client";

import { getCountryName } from "@donationwatch/core/utils/countries";
import {
  formatCompactCountryCurrency,
  formatNumber,
  formatOneFractionPercent,
  formatPercentFormat,
  formatYearsRange,
} from "@donationwatch/core/utils/formatter";
import { ImageDown } from "lucide-react";
import { useMemo } from "react";

import { ErrorAlert, InfoAlert } from "@/components/alert";
import {
  ChartCard,
  type ChartCardContextValue,
} from "@/components/charts/expandable-react-echart";
import { FilterEmptyState } from "@/components/filter/filter-empty-state";
import { ExpandableCard } from "@/components/layout/expandable-card";
import { PartyColorDot } from "@/components/parties/party-color-dot";
import { useRequiredCountryConfig } from "@/components/providers/country-provider";
import { useBrowserBasedLocale } from "@/hooks/use-browser-based-locale";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";
import { useDarkColorScheme } from "@/hooks/use-media-query";

import { BallButtons, FieldCardFrame, useTotalLabel } from "./field-card-frame";
import { FieldProvider, useField } from "./field-context";
import { useFieldParams } from "./field-params";
import { FieldStage, useHalfTexts } from "./field-stage";
import { measureArea, measureBall, roundBalls } from "./measure";
import { saveImage } from "./save-image";

/** The covered ground in words: "2.2 soccer fields". */
const useAreaText = (): string => {
  const { set } = useField();
  const t = useTranslations("soccer_fields");
  const locale = useBrowserBasedLocale();
  const balls = set?.balls ?? 0;
  if (balls === 0) return "";
  const { fields } = measureArea(balls);
  if (fields === null) {
    return t("balls", {
      count: balls,
      formattedCount: formatNumber(locale, balls),
    });
  }
  if (fields >= 1) {
    const count = Math.round(fields * 10) / 10;
    return t("area.fields", {
      count,
      formattedCount: formatNumber(locale, count),
    });
  }
  const format = fields < 0.1 ? formatOneFractionPercent : formatPercentFormat;
  return t("area.field", { share: format(locale, fields) });
};

/** The sentences that explain the balls with the current numbers. */
const useCaption = (): string => {
  const {
    set,
    state: { isEmpty },
  } = useField();
  const {
    state: { view },
  } = useFieldParams();
  const t = useTranslations("soccer_fields");
  const country = useRequiredCountryConfig();
  const locale = useBrowserBasedLocale();
  if (!set || isEmpty) return "";
  const { ballValue, coinValue } = measureBall(country);
  const format = (amount: number) =>
    formatCompactCountryCurrency(locale, amount, country);
  const balls = roundBalls(set.balls);
  const { part } = measureArea(set.balls);
  return [
    t("caption.balls", {
      count: balls,
      formattedCount: formatNumber(locale, balls),
      ballValue: format(ballValue),
      coin: format(coinValue),
    }),
    part
      ? t(`area.part.${part.id}`, {
          share: formatPercentFormat(locale, part.share),
        })
      : "",
    t(`caption.${view}`),
    set.bundledCount > 0
      ? t("caption.bundled", { ballValue: format(ballValue) })
      : "",
  ]
    .filter(Boolean)
    .join(" ");
};

const SaveImageTool = () => {
  const {
    engine,
    set,
    parties,
    state: { layout, isEmpty },
  } = useField();
  const {
    state: { view, years },
  } = useFieldParams();
  const t = useTranslations("soccer_fields");
  const describeHalf = useHalfTexts();
  const tChart = useTranslations("chart");
  const tCountries = useTranslations("countries");
  const country = useRequiredCountryConfig();
  const locale = useBrowserBasedLocale();
  const dark = useDarkColorScheme();
  const totalLabel = useTotalLabel();
  const area = useAreaText();
  const caption = useCaption();
  if (!set || isEmpty) return null;

  const handleClick = () => {
    const format = (amount: number) =>
      formatCompactCountryCurrency(locale, amount, country);
    void saveImage(engine, {
      title: getCountryName(country, tCountries),
      totalLabel,
      total: `${format(set.sum)} = ${area}`,
      caption,
      footer: `donation.watch · ${t("image_source", { source: country.source.name })}`,
      fileName: `soccer-fields-donationwatch-${country.id}-${formatYearsRange(years).replaceAll(" ", "")}-${view}.png`,
      dark,
      covered: layout.covered,
      // the names on the field explain the colors of the parties already
      legend:
        view === "parties"
          ? []
          : parties.map(({ name, color, sum }) => ({
              name,
              color,
              sum: format(sum),
            })),
      describe: ({ kind, id }) => {
        if (kind === "person") {
          return { first: t("person", { height: formatNumber(locale, 1.8) }) };
        }
        if (kind === "tile") {
          const { amount, donor, party } = set.patches[id];
          const { color } = parties[party];
          const second = donor ?? t("card.unnamed");
          return { first: format(amount), second, color };
        }
        if (view === "mixed") return describeHalf(id);
        const party = parties[id];
        if (!party) return null;
        const { name, color, sum } = party;
        return { first: name, second: format(sum), color };
      },
    });
  };

  return (
    <button
      type="button"
      className="hover:text-primary-800 dark:hover:text-primary-400 cursor-pointer p-2"
      onClick={handleClick}
      title={tChart("save_as_image")}
      aria-label={tChart("save_as_image")}
    >
      <ImageDown size={18} />
    </button>
  );
};

/** The colors of the parties, for the big card without a party selector. */
const PartyLegend = () => {
  const { parties } = useField();
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
      {parties.map((party) => (
        <li key={party.id ?? "other"} className="flex items-center gap-1.5">
          <PartyColorDot color={party.color} />
          {party.name}
        </li>
      ))}
    </ul>
  );
};

/** The card with the field. Its reset tool and footer follow the field. */
const FieldCardContent = () => {
  const {
    engine,
    state: { isSupported, hasError, isEmpty, isLoading, isMessy, layout },
  } = useField();
  const {
    actions: { reset },
  } = useFieldParams();
  const t = useTranslations("soccer_fields");
  const tData = useTranslations("data");
  const totalLabel = useTotalLabel();
  const area = useAreaText();
  const caption = useCaption();

  if (hasError) return <ErrorAlert>{tData("error")}</ErrorAlert>;
  if (isSupported === false) return <InfoAlert>{t("unsupported")}</InfoAlert>;

  return (
    <FieldCardFrame
      tools={
        <>
          <ChartCard.ResetZoomTool />
          <SaveImageTool />
          <ChartCard.ExpandTool />
        </>
      }
      headline={
        <>
          <span
            ref={engine.setTotalElement}
            data-testid="soccer-fields-total"
          />
          {area ? <span>= {area}</span> : null}
        </>
      }
      caption={caption}
      // the names on the field explain the colors of the parties already
      legend={layout.view === "mixed" ? <PartyLegend /> : null}
      buttons={
        <BallButtons
          isMessy={isMessy}
          disabled={isEmpty}
          onKick={() => engine.kick()}
          onReplay={() => engine.replay()}
        />
      }
    >
      {isEmpty && !isLoading ? (
        <FilterEmptyState onReset={reset} />
      ) : (
        <FieldStage label={`${totalLabel}. ${area}. ${caption}`} />
      )}
    </FieldCardFrame>
  );
};

const NO_CHART = { current: undefined };
const inert = () => {};

/** Gives the parts of the chart card the state of the field. */
const FieldChartCard = () => {
  const {
    engine,
    state: { isCameraMoved },
  } = useField();
  const {
    state: { years, isFiltered },
  } = useFieldParams();
  const title = useTotalLabel();
  const value = useMemo<ChartCardContextValue>(
    () => ({
      state: { isZoomed: isCameraMoved, isFiltered, isNearViewport: true },
      actions: { handleZoom: inert, resetZoom: () => engine.resetCamera() },
      meta: { echartsRef: NO_CHART, nearViewportRef: inert, years },
    }),
    [engine, isCameraMoved, isFiltered, years],
  );

  return (
    <ExpandableCard.Provider title={title}>
      <ChartCard.Context value={value}>
        <FieldCardContent />
      </ChartCard.Context>
    </ExpandableCard.Provider>
  );
};

export const FieldCard = () => (
  <FieldProvider>
    <FieldChartCard />
  </FieldProvider>
);
