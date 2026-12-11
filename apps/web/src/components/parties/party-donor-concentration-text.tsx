"use client";

import type { Party } from "@donationwatch/core/types/party";
import type { DonorConcentrationSummary } from "@donationwatch/core/utils/donor-insights";

import { PartyField } from "@donationwatch/core/types/party";
import { Features, hasFeature } from "@donationwatch/core/utils/features";
import {
  formatCompactCountryCurrency,
  formatNumber,
  formatPercentFormat,
} from "@donationwatch/core/utils/formatter";

import { PARETO_TOP_DONORS } from "@/components/charts/options/donor-concentration-options";
import { DonorLink } from "@/components/donors/donor-link";
import { useRequiredCountryConfig } from "@/components/providers/country-provider";
import { Translation } from "@/components/translation";
import { useBrowserBasedLocale } from "@/hooks/use-browser-based-locale";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";

/** The intro above the chart: the question and how to read the chart. */
export const PartyDonorConcentrationIntro = ({ party }: { party: Party }) => {
  const country = useRequiredCountryConfig();
  const browserBasedLocale = useBrowserBasedLocale();
  const t = useTranslations("party.donor_concentration");
  const key = hasFeature(country, Features.DonationType)
    ? "intro_without_public_funds"
    : "intro";
  return (
    <p>
      {t(key, {
        party: party[PartyField.Short],
        count: PARETO_TOP_DONORS,
        formattedCount: formatNumber(browserBasedLocale, PARETO_TOP_DONORS),
      })}
    </p>
  );
};

/** The findings below the chart. */
export const PartyDonorConcentrationText = ({
  party,
  summary,
}: {
  party: Party;
  summary: DonorConcentrationSummary;
}) => {
  const country = useRequiredCountryConfig();
  const locale = useBrowserBasedLocale();
  const t = useTranslations("party.donor_concentration");

  const top = summary.topDonor;
  if (!top) return null;

  const partyName = party[PartyField.Short];
  const top1Share = formatPercentFormat(locale, summary.top1Share);
  const topAmount = formatCompactCountryCurrency(locale, top.sum, country);

  return (
    <p>
      <Translation
        t={t}
        translationId="top_donor"
        variables={{
          party: partyName,
          donor: <DonorLink donor={top.name} />,
          amount: topAmount,
          share: top1Share,
        }}
      />
      {summary.top5Share !== undefined && summary.top10Share !== undefined
        ? ` ${t("top_groups_5_and_10", {
            top5Share: formatPercentFormat(locale, summary.top5Share),
            top10Share: formatPercentFormat(locale, summary.top10Share),
          })}`
        : summary.top5Share !== undefined
          ? ` ${t("top_groups_5", {
              top5Share: formatPercentFormat(locale, summary.top5Share),
            })}`
          : null}
      {summary.donorsForHalf !== undefined
        ? ` ${t("half_reached", {
            half: summary.donorsForHalf,
            formattedHalf: formatNumber(locale, summary.donorsForHalf),
            total: summary.namedDonorCount,
            formattedTotal: formatNumber(locale, summary.namedDonorCount),
          })}`
        : ` ${t("half_not_reached")}`}
    </p>
  );
};
