"use client";

import type { Donation } from "@donationwatch/core/types/donation";
import type { Party } from "@donationwatch/core/types/party";
import type { DonorChurnSummary } from "@donationwatch/core/utils/donor-insights";

import { PartyField } from "@donationwatch/core/types/party";
import { Features, hasFeature } from "@donationwatch/core/utils/features";
import { useState } from "react";

import { DonorChurnChart } from "@/components/charts/donor-churn-chart";
import { LoadingChartCard } from "@/components/charts/expandable-react-echart";
import {
  computeDonorChurn,
  summarizeDonorChurn,
} from "@/components/charts/options/donor-churn-options";
import { ArticleSection } from "@/components/layout/article";
import {
  PartyDonorChurnIntro,
  PartyDonorChurnText,
} from "@/components/parties/party-donor-churn-text";
import { useRequiredCountryConfig } from "@/components/providers/country-provider";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";

const SECTION_ID = "sec-party-donor-churn";

/** New, returning and lost donors of a party per year. */
export const PartyDonorChurnSection = ({
  party,
  donations,
  ssrSummary,
}: {
  party: Party;
  donations?: Donation[];
  ssrSummary?: DonorChurnSummary;
}) => {
  const country = useRequiredCountryConfig();
  const t = useTranslations("party.donor_churn");
  // Read the clock once, not on every render
  const [now] = useState(() => Date.now());
  const rows = donations
    ? computeDonorChurn(donations, String(new Date(now).getFullYear()))
    : null;
  const summary = rows ? summarizeDonorChurn(rows) : ssrSummary;

  if (!summary) return null;

  const name = party[PartyField.Short];
  const chartTitle = t("chart_title", { party: name });
  const chartSubtitle = hasFeature(country, Features.DonationType)
    ? t("chart_subtitle_without_public_funds")
    : t("chart_subtitle");

  return (
    <ArticleSection
      id={SECTION_ID}
      title={t("title", { party: name })}
      tocTitle={t("toc_title")}
    >
      <div className="mb-8 flex min-w-0 flex-col gap-6">
        <PartyDonorChurnIntro party={party} />
        {rows ? (
          <DonorChurnChart
            title={chartTitle}
            subtitle={chartSubtitle}
            rows={rows}
          />
        ) : (
          <LoadingChartCard
            height={420}
            title={chartTitle}
            subtitle={chartSubtitle}
            feature="bar"
          />
        )}
        <PartyDonorChurnText party={party} summary={summary} />
      </div>
    </ArticleSection>
  );
};
