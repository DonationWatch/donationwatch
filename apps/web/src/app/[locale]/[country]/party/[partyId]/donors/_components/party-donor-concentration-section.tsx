"use client";

import type { Donation } from "@donationwatch/core/types/donation";
import type { Party } from "@donationwatch/core/types/party";
import type { DonorConcentrationSummary } from "@donationwatch/core/utils/donor-insights";

import { PartyField } from "@donationwatch/core/types/party";
import { donationYear } from "@donationwatch/core/utils/date";
import { Features, hasFeature } from "@donationwatch/core/utils/features";

import { DonorParetoChart } from "@/components/charts/donor-pareto-chart";
import { LoadingChartCard } from "@/components/charts/expandable-react-echart";
import {
  PARETO_TOP_DONORS,
  computeDonorConcentration,
  summarizeDonorConcentration,
} from "@/components/charts/options/donor-concentration-options";
import { ArticleSection } from "@/components/layout/article";
import {
  PartyDonorConcentrationIntro,
  PartyDonorConcentrationText,
} from "@/components/parties/party-donor-concentration-text";
import { useRequiredCountryConfig } from "@/components/providers/country-provider";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";

const SECTION_ID = "sec-party-donor-concentration";

/** How much of a party's disclosed donations comes from its biggest donors. */
export const PartyDonorConcentrationSection = ({
  party,
  donations,
  ssrSummary,
}: {
  party: Party;
  donations?: Donation[];
  ssrSummary?: DonorConcentrationSummary;
}) => {
  const country = useRequiredCountryConfig();
  const t = useTranslations("party.donor_concentration");
  const name = party[PartyField.Short];

  const concentration = donations ? computeDonorConcentration(donations) : null;
  const summary = concentration
    ? summarizeDonorConcentration(concentration)
    : ssrSummary;

  if (!summary) return null;

  const years = donations
    ? [...new Set(donations.map(donationYear))].toSorted()
    : [];
  const chartTitle = t("chart_title", {
    count: PARETO_TOP_DONORS,
    party: name,
  });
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
        <PartyDonorConcentrationIntro party={party} />
        {concentration ? (
          <DonorParetoChart
            title={chartTitle}
            subtitle={chartSubtitle}
            party={party}
            concentration={concentration}
            years={years}
          />
        ) : (
          <LoadingChartCard
            height={420}
            title={chartTitle}
            subtitle={chartSubtitle}
            feature="bar"
          />
        )}
        <PartyDonorConcentrationText party={party} summary={summary} />
      </div>
    </ArticleSection>
  );
};
