"use client";

import { PartyField } from "@donationwatch/core/types/party";
import { donationYear } from "@donationwatch/core/utils/date";
import { Features, hasFeature } from "@donationwatch/core/utils/features";
import { formatNumber } from "@donationwatch/core/utils/formatter";

import {
  DonorParetoChart,
  DonorParetoChartLoading,
} from "@/components/charts/donor-pareto-chart";
import {
  PARETO_TOP_DONORS,
  computeDonorConcentration,
  summarizeDonorConcentration,
} from "@/components/charts/options/donor-concentration-options";
import { ArticleSection } from "@/components/layout/article";
import { usePartyDonations } from "@/components/parties/party-donations-context";
import {
  PartyDonorConcentrationIntro,
  PartyDonorConcentrationText,
} from "@/components/parties/party-donor-concentration-text";
import { useRequiredCountryConfig } from "@/components/providers/country-provider";
import { useBrowserBasedLocale } from "@/hooks/use-browser-based-locale";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";

const SECTION_ID = "sec-party-donor-concentration";

/** How much of a party's disclosed donations comes from its biggest donors. */
export const PartyDonorConcentrationSection = () => {
  const {
    state: { donations, isPending },
    meta: { party, ssrStats },
  } = usePartyDonations();
  const country = useRequiredCountryConfig();
  const t = useTranslations("party.donor_concentration");
  const browserBasedLocale = useBrowserBasedLocale();
  const name = party[PartyField.Short];

  const activeDonations = isPending ? undefined : donations;
  const concentration = activeDonations
    ? computeDonorConcentration(activeDonations)
    : null;
  const summary = concentration
    ? summarizeDonorConcentration(concentration)
    : ssrStats?.concentration;

  if (!summary) return null;

  const years = activeDonations
    ? [...new Set(activeDonations.map(donationYear))].toSorted()
    : [];
  const chartTitle = t("chart_title", {
    count: PARETO_TOP_DONORS,
    formattedCount: formatNumber(browserBasedLocale, PARETO_TOP_DONORS),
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
          <DonorParetoChartLoading
            title={chartTitle}
            subtitle={chartSubtitle}
          />
        )}
        <PartyDonorConcentrationText party={party} summary={summary} />
      </div>
    </ArticleSection>
  );
};
