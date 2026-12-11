"use client";

import type { PartyWeightSummary } from "@donationwatch/core/utils/party-weight";

import {
  formatCompactCountryCurrency,
  formatPercentFormat,
} from "@donationwatch/core/utils/formatter";
import { cn } from "@donationwatch/ui/lib/utils";
import { useLocale } from "next-intl";
import { type PropsWithChildren, createContext, use } from "react";

import { ExpandableCard } from "@/components/layout/expandable-card";
import { TextPartyLink } from "@/components/parties/text-party-link";
import { useRequiredCountryConfig } from "@/components/providers/country-provider";
import { useBrowserBasedLocale } from "@/hooks/use-browser-based-locale";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";

interface PartyWeightContextValue {
  state: { summary: PartyWeightSummary };
  meta: { donorName: string };
}

const PartyWeightContext = createContext<PartyWeightContextValue | null>(null);

const usePartyWeight = (): PartyWeightContextValue => {
  const ctx = use(PartyWeightContext);
  if (!ctx) {
    throw new Error(
      "PartyWeightCard subcomponents must be used within PartyWeightCard.Provider",
    );
  }
  return ctx;
};

const PartyWeightProvider = ({
  summary,
  donorName,
  children,
}: PropsWithChildren<{ summary: PartyWeightSummary; donorName: string }>) => (
  <PartyWeightContext value={{ state: { summary }, meta: { donorName } }}>
    {children}
  </PartyWeightContext>
);

/**
 * Brand ramp in steps of ten percentage points, the last step for 50% and
 * more. Dark mode runs from deep to light indigo so low shares stay quiet on
 * the dark card.
 */
const STEPS = [
  "bg-primary-100 text-zinc-950 dark:bg-primary-950 dark:text-zinc-100",
  "bg-primary-200 text-zinc-950 dark:bg-primary-900 dark:text-zinc-100",
  "bg-primary-300 text-zinc-950 dark:bg-primary-800 dark:text-zinc-100",
  "bg-primary-400 text-zinc-950 dark:bg-primary-700 dark:text-white",
  "bg-primary-600 text-white dark:bg-primary-500 dark:text-white",
  "bg-primary-800 text-white dark:bg-primary-300 dark:text-zinc-950",
] as const;

const stepFor = (share: number) =>
  Math.min(STEPS.length - 1, Math.floor(share * 10));

const usePercent = () => {
  const locale = useBrowserBasedLocale();
  return (share: number) =>
    share > 0 && share < 0.005
      ? `<${formatPercentFormat(locale, 0.01)}`
      : formatPercentFormat(locale, share);
};

const useMoney = () => {
  const locale = useBrowserBasedLocale();
  const country = useRequiredCountryConfig();
  return (v: number) => formatCompactCountryCurrency(locale, v, country);
};

/** Card frame with descriptive title and provenance footer. */
const PartyWeightFrame = ({ children }: PropsWithChildren) => {
  const {
    state: { summary },
    meta: { donorName },
  } = usePartyWeight();
  const t = useTranslations("donor.party_weight");

  return (
    <ExpandableCard.Provider title={t("chart_title", { donor: donorName })}>
      <ExpandableCard.Frame>
        <ExpandableCard.Header titleAs="h3" subtitle={t("chart_subtitle")}>
          <ExpandableCard.ExpandTool />
        </ExpandableCard.Header>
        <div className="min-w-0 px-4 py-4">{children}</div>
        <ExpandableCard.Footer years={summary.years}>
          <ExpandableCard.FooterNote>{t("footnote")}</ExpandableCard.FooterNote>
        </ExpandableCard.Footer>
      </ExpandableCard.Frame>
    </ExpandableCard.Provider>
  );
};

const PartyWeightLegend = () => {
  const t = useTranslations("donor.party_weight");
  const locale = useBrowserBasedLocale();
  const last = STEPS.length - 1;
  const label = (i: number) =>
    i === 0
      ? formatPercentFormat(locale, 0)
      : i === last
        ? `${formatPercentFormat(locale, i / 10)}+`
        : i % 2 === 0
          ? formatPercentFormat(locale, i / 10)
          : "";

  // Grid keeps the caption centered on the swatch bar, not on bar + ticks.
  // Cells print their own values, so the color scale is hidden from screen
  // readers and only the caption is read.
  return (
    <div className="text-muted-foreground mb-6 grid grid-cols-[auto_auto] items-center gap-x-3 gap-y-1 text-xs">
      <span className="text-right">{t("legend")}</span>
      <span className="flex" aria-hidden>
        {STEPS.map((step) => (
          <span key={step} className={cn("block h-2.5 w-8", step)} />
        ))}
      </span>
      <span aria-hidden />
      <span className="flex" aria-hidden>
        {STEPS.map((step, i) => (
          <span key={step} className="w-8 tabular-nums">
            {label(i)}
          </span>
        ))}
      </span>
    </div>
  );
};

/** Party × year table; the peak cell is outlined. */
const PartyWeightGrid = () => {
  const {
    state: { summary },
  } = usePartyWeight();
  const t = useTranslations("donor.party_weight");
  const locale = useLocale();
  const pct = usePercent();
  const money = useMoney();
  const { cells, years, parties, peak } = summary;
  const byKey = new Map(cells.map((c) => [`${c.partyId}|${c.year}`, c]));

  return (
    // A scrollable region needs a tab stop and a name for keyboard users
    <div
      role="region"
      aria-label={t("legend")}
      tabIndex={0}
      className="max-w-full overflow-x-auto"
    >
      <table className="border-separate border-spacing-[3px] text-sm">
        <caption className="sr-only">{t("legend")}</caption>
        <thead>
          <tr>
            <td />
            {years.map((year) => (
              <th
                key={year}
                scope="col"
                className="text-muted-foreground pb-1 text-xs font-medium tabular-nums"
              >
                <abbr title={year} className="no-underline">
                  ’{year.slice(2)}
                </abbr>
              </th>
            ))}
            <th
              scope="col"
              className="text-muted-foreground pb-1 pl-3 text-right text-xs font-medium"
            >
              {t("total_given")}
            </th>
          </tr>
        </thead>
        <tbody>
          {parties.map(({ partyId, donorSum }) => (
            <tr key={partyId}>
              <th
                scope="row"
                className="pr-3 text-left font-medium whitespace-nowrap"
              >
                <TextPartyLink party={partyId} locale={locale} />
              </th>
              {years.map((year) => {
                const cell = byKey.get(`${partyId}|${year}`);
                if (!cell) {
                  return (
                    <td
                      key={year}
                      className="h-10 w-14 rounded-xs border border-dashed border-zinc-200 dark:border-zinc-700"
                    />
                  );
                }
                return (
                  <td
                    key={year}
                    title={t("cell_title", {
                      sum: money(cell.donorSum),
                      total: money(cell.partySum),
                    })}
                    className={cn(
                      "h-10 w-14 rounded-xs text-center text-xs tabular-nums",
                      STEPS[stepFor(cell.share)],
                      cell === peak &&
                        "outline-2 outline-offset-1 outline-zinc-900 dark:outline-white",
                    )}
                  >
                    {pct(cell.share)}
                  </td>
                );
              })}
              <td className="pl-3 text-right whitespace-nowrap tabular-nums">
                {money(donorSum)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

/**
 * Centers the legend and grid as one block and aligns its parts on the
 * block's right edge, so the scale ends where the grid ends.
 */
const PartyWeightChart = ({ children }: PropsWithChildren) => (
  <div className="mx-auto flex w-fit max-w-full flex-col items-end py-2">
    {children}
  </div>
);

/** One sentence that spells out the outlined peak cell. */
const PartyWeightPeak = () => {
  const {
    state: {
      summary: { peak },
    },
    meta: { donorName },
  } = usePartyWeight();
  const t = useTranslations("donor.party_weight");
  const locale = useLocale();
  const pct = usePercent();
  const money = useMoney();

  return (
    <p className="mt-6 text-sm">
      {t.rich("peak", {
        share: pct(peak.share),
        sum: money(peak.donorSum),
        total: money(peak.partySum),
        party: () => <TextPartyLink party={peak.partyId} locale={locale} />,
        year: peak.year,
        donor: donorName,
        b: (chunks) => <span className="font-semibold">{chunks}</span>,
      })}
    </p>
  );
};

export const PartyWeightCard = {
  Provider: PartyWeightProvider,
  Frame: PartyWeightFrame,
  Chart: PartyWeightChart,
  Legend: PartyWeightLegend,
  Grid: PartyWeightGrid,
  Peak: PartyWeightPeak,
};
