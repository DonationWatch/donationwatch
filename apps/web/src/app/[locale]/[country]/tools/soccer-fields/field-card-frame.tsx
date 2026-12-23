"use client";

import type { ReactNode } from "react";

import { PartyField } from "@donationwatch/core/types/party";
import { mayHaveStateFunding } from "@donationwatch/core/utils/features";
import {
  formatAnd,
  formatCompactCountryCurrency,
  formatNumber,
  formatYearsRange,
} from "@donationwatch/core/utils/formatter";
import { Button } from "@donationwatch/ui/components/button";
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@donationwatch/ui/components/toggle-group";
import { cn } from "@donationwatch/ui/lib/utils";
import { Footprints, RotateCcw } from "lucide-react";
import { useLocale } from "next-intl";

import {
  ChartCard,
  getChartCanvasHeight,
} from "@/components/charts/expandable-react-echart";
import {
  ExpandableCard,
  useExpandableCardContext,
} from "@/components/layout/expandable-card";
import Loading from "@/components/loading/loading";
import {
  useParties,
  useRequiredCountryConfig,
} from "@/components/providers/country-provider";
import { useBrowserBasedLocale } from "@/hooks/use-browser-based-locale";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";

import { FIELD_VIEWS } from "./_engine/views";
import { useFieldParams } from "./field-params";

/** On a phone in landscape, the field would have no space left. */
export const STAGE_CLASS = "min-h-80";
export const STAGE_STYLE = { height: getChartCanvasHeight(640, "screen") };

/** Names of more parties than this do not fit into the title. */
const MAX_NAMED_PARTIES = 4;

/** What the balls count: the money, the parties and the years. */
export const useTotalLabel = (): string => {
  const {
    state: { selectedPartyIds, years },
  } = useFieldParams();
  const t = useTranslations("soccer_fields.total_label");
  const locale = useLocale();
  const browserBasedLocale = useBrowserBasedLocale();
  const country = useRequiredCountryConfig();
  const names = useParties()
    .filter((party) => selectedPartyIds.has(party[PartyField.Id]))
    .map((party) => party[PartyField.Short]);

  const scope = {
    years: formatYearsRange(years),
    minAmount: formatCompactCountryCurrency(
      browserBasedLocale,
      country.minPublicDonationAmount,
      country,
    ),
  };
  if (names.length === 0) return t("all", scope);
  if (names.length <= MAX_NAMED_PARTIES) {
    return t("named", { ...scope, parties: formatAnd(locale, names) });
  }
  return t("counted", {
    ...scope,
    count: names.length,
    formattedCount: formatNumber(browserBasedLocale, names.length),
  });
};

export const ViewSwitch = () => {
  const {
    state: { view },
    actions: { setView },
  } = useFieldParams();
  const t = useTranslations("soccer_fields.view");

  return (
    <ToggleGroup
      aria-label={t("label")}
      variant="outline"
      size="lg"
      spacing={0}
      value={[view]}
      onValueChange={(value: string[]) => {
        // a second press on the active view keeps it
        const next = FIELD_VIEWS.find((option) => option === value.at(-1));
        if (next) setView(next);
      }}
    >
      {FIELD_VIEWS.map((option) => (
        <ToggleGroupItem key={option} value={option}>
          {t(option)}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
};

export const BallButtons = ({
  isMessy = false,
  disabled = false,
  onKick,
  onReplay,
}: {
  isMessy?: boolean;
  disabled?: boolean;
  onKick?: () => void;
  onReplay?: () => void;
}) => {
  const t = useTranslations("soccer_fields");
  return (
    <div className="flex shrink-0 gap-2">
      <Button
        variant="outline"
        size="lg"
        disabled={disabled}
        onClick={() => onKick?.()}
      >
        <Footprints />
        {t("kick")}
      </Button>
      <Button
        variant="outline"
        size="lg"
        disabled={disabled}
        onClick={() => onReplay?.()}
      >
        <RotateCcw />
        {isMessy ? t("tidy") : t("replay")}
      </Button>
    </div>
  );
};

/** The chart card around the field, also while the field loads. */
export const FieldCardFrame = ({
  tools,
  headline,
  caption,
  legend,
  buttons,
  children,
}: {
  /** Icon buttons in the header. */
  tools?: ReactNode;
  /** The big number. */
  headline?: ReactNode;
  caption?: string;
  /** Explains the colors where the party selector is out of sight. */
  legend?: ReactNode;
  buttons: ReactNode;
  /** The field. */
  children: ReactNode;
}) => {
  const {
    state: { isExpanded },
  } = useExpandableCardContext();
  const t = useTranslations("soccer_fields");
  const country = useRequiredCountryConfig();

  return (
    <ChartCard.Frame>
      <ChartCard.Header>{tools}</ChartCard.Header>
      <ExpandableCard.Toolbar>
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
            <p className="flex min-h-9 flex-wrap items-baseline gap-x-[0.25em] text-3xl font-semibold tracking-tight tabular-nums">
              {headline}
            </p>
            <ViewSwitch />
          </div>
          <p className={cn("min-h-5 text-sm", isExpanded && "max-lg:hidden")}>
            {caption}
          </p>
          {isExpanded ? legend : null}
        </div>
      </ExpandableCard.Toolbar>
      {children}
      <div className="flex w-full shrink-0 flex-wrap-reverse items-center justify-between gap-x-6 gap-y-3 px-4 pt-3 pb-1">
        <p className="text-muted-foreground text-xs">
          <span className="pointer-coarse:hidden">{t("hint.mouse")}</span>
          <span className="hidden pointer-coarse:inline">
            {t("hint.touch")}
          </span>
        </p>
        {buttons}
      </div>
      <ChartCard.Footer>
        {mayHaveStateFunding(country) ? (
          <ChartCard.FooterNote>
            {t("excluding_state_funding")}
          </ChartCard.FooterNote>
        ) : null}
      </ChartCard.Footer>
    </ChartCard.Frame>
  );
};

/** The card at its final size, before the field and the donations load. */
export const FieldCardLoading = () => {
  const {
    state: { years },
  } = useFieldParams();
  const title = useTotalLabel();

  return (
    <ChartCard.Provider years={years} title={title}>
      <FieldCardFrame buttons={<BallButtons disabled />}>
        <div
          style={STAGE_STYLE}
          className={cn(
            "grid w-full place-items-center border-y border-zinc-200 bg-[#f3f5ff] dark:border-zinc-700 dark:bg-[#17171c]",
            STAGE_CLASS,
          )}
        >
          <Loading />
        </div>
      </FieldCardFrame>
    </ChartCard.Provider>
  );
};
