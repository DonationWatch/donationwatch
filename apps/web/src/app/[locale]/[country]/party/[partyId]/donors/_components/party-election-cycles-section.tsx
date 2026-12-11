"use client";

import { PartyField } from "@donationwatch/core/types/party";
import { donationYear } from "@donationwatch/core/utils/date";
import {
  ELECTION_CYCLE_FINAL_DAYS,
  computeElectionCycles,
  summarizeElectionCycles,
  toElectionCyclesHeadline,
} from "@donationwatch/core/utils/election-cycles";
import {
  formatCompactCountryCurrency,
  formatNumber,
} from "@donationwatch/core/utils/formatter";
import { useMemo, useState } from "react";

import {
  ElectionCycleChart,
  ElectionCycleChartLoading,
} from "@/components/charts/election-cycle-chart";
import { ArticleSection } from "@/components/layout/article";
import { usePartyDonations } from "@/components/parties/party-donations-context";
import { useRequiredCountryConfig } from "@/components/providers/country-provider";
import { useBrowserBasedLocale } from "@/hooks/use-browser-based-locale";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";

const SECTION_ID = "sec-party-election-cycles";

/** How a party's disclosed donations build up from one election to the next. */
export const PartyElectionCyclesSection = () => {
  const {
    state: { donations, isPending },
    meta: { party, ssrStats },
  } = usePartyDonations();
  const country = useRequiredCountryConfig();
  const locale = useBrowserBasedLocale();
  const t = useTranslations("party.election_cycles");
  // Read the clock once, not on every render
  const [now] = useState(() => Date.now());

  const result = useMemo(
    () =>
      isPending ? undefined : computeElectionCycles(donations, country, now),
    [donations, country, now, isPending],
  );
  const summary = result ? summarizeElectionCycles(result.cycles) : undefined;
  const headline = summary
    ? toElectionCyclesHeadline(summary)
    : isPending
      ? ssrStats?.electionCycles
      : undefined;
  const years = useMemo(
    () => [...new Set(donations.map((d) => donationYear(d)))].toSorted(),
    [donations],
  );

  if (!headline) return null;

  const name = party[PartyField.Short];
  const money = (v: number) => formatCompactCountryCurrency(locale, v, country);
  // Totals name the disclosure threshold, or they read as all money received
  const minSum = money(country.minPublicDonationAmount);
  const chartTitle = t("chart_title", { party: name });
  const subtitle = t("chart_subtitle");
  // Lead with the party's own numbers before the chart-reading note
  const cycleSummary = t(
    headline.isRecord ? "summary_cycle_record" : "summary_cycle",
    {
      party: name,
      sum: money(headline.latestSum),
      year: headline.latestYear,
      minSum,
    },
  );
  const introFinal =
    headline.finalStretchSum > 0
      ? t("intro_final", {
          count: ELECTION_CYCLE_FINAL_DAYS,
          formattedCount: formatNumber(locale, ELECTION_CYCLE_FINAL_DAYS),
          party: name,
          sum: money(headline.finalStretchSum),
          year: headline.latestYear,
          minSum,
        })
      : undefined;

  const footnote = summary?.current?.isElectionEstimated
    ? t("estimated_election", { year: summary.current.year })
    : undefined;
  const yearOnlyNote = result?.yearOnlyCount ? t("full_dates_only") : undefined;
  const footnotes = [footnote, yearOnlyNote].filter(
    (note) => note !== undefined,
  );

  return (
    <ArticleSection
      id={SECTION_ID}
      title={t("title", { party: name })}
      tocTitle={t("toc_title")}
    >
      <div className="mb-8 flex min-w-0 flex-col gap-6">
        <p>
          {cycleSummary}
          {introFinal ? ` ${introFinal}` : null} {t("intro", { party: name })}
        </p>
        {result && summary ? (
          <ElectionCycleChart
            title={chartTitle}
            subtitle={subtitle}
            years={years}
            footnotes={footnotes}
            cycles={result.cycles}
          />
        ) : (
          <ElectionCycleChartLoading
            title={chartTitle}
            subtitle={subtitle}
            years={years}
          />
        )}
      </div>
    </ArticleSection>
  );
};
