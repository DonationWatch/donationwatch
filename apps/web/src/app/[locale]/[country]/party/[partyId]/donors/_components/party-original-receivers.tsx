"use client";

import { PartyField } from "@donationwatch/core/types/party";
import {
  formatCountryCurrency,
  formatNumber,
} from "@donationwatch/core/utils/formatter";
import { computeOriginalReceivers } from "@donationwatch/data/queries/original-receivers";
import { useMemo } from "react";

import { RankBadge } from "@/components/donations/ranking-item";
import { RouteDonationsReady } from "@/components/donations/route-donations-context";
import { ArticleSection } from "@/components/layout/article";
import { usePartyDonations } from "@/components/parties/party-donations-context";
import { PercentageHint } from "@/components/percentage-hint";
import { useRequiredCountryConfig } from "@/components/providers/country-provider";
import { useBrowserBasedLocale } from "@/hooks/use-browser-based-locale";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";

import {
  PartyViaTreemap,
  PartyViaTreemapLoading,
} from "./original-receivers/party-via-treemap";

const SECTION_ID = "sec-party-via-committees";

interface LoadedPartyViaTreemapProps {
  title: string;
  subtitle: string;
}

/** Every committee of the party; render it inside `RouteDonationsReady`. */
const LoadedPartyViaTreemap = ({
  title,
  subtitle,
}: LoadedPartyViaTreemapProps) => {
  const {
    state: { donations },
    meta: { party },
  } = usePartyDonations();
  const committees = useMemo(
    () => computeOriginalReceivers(donations),
    [donations],
  );

  return (
    <PartyViaTreemap
      party={party}
      items={committees}
      title={title}
      subtitle={subtitle}
    />
  );
};

export const PartyOriginalReceivers = () => {
  const {
    state: { stats },
    meta: { party },
  } = usePartyDonations();
  const countryConfig = useRequiredCountryConfig();
  const browserBasedLocale = useBrowserBasedLocale();
  const tCommittees = useTranslations("party.committees");

  // The text reads the stats; the treemap waits for the loaded donations
  const summary = stats?.originalReceivers;
  if (!summary) return null;

  const { sum, committeeCount, top } = summary;
  const partyName = party[PartyField.Short];
  const treemapTitle = tCommittees("treemap.title", { party: partyName });
  const treemapSubtitle = tCommittees("treemap.subtitle");

  const formattedAmount = formatCountryCurrency(
    browserBasedLocale,
    sum,
    countryConfig,
  );

  return (
    <ArticleSection id={SECTION_ID} title={tCommittees("title")}>
      <div className="mb-8 flex min-w-0 flex-col gap-6">
        <div className="space-y-4">
          <p>
            {tCommittees("p0", {
              party: partyName,
              count: committeeCount,
              formattedCount: formatNumber(browserBasedLocale, committeeCount),
              amount: formattedAmount,
            })}
          </p>
          <p>{tCommittees("top_intro")}</p>
        </div>

        <RouteDonationsReady
          fallback={
            <PartyViaTreemapLoading
              title={treemapTitle}
              subtitle={treemapSubtitle}
            />
          }
        >
          <LoadedPartyViaTreemap
            title={treemapTitle}
            subtitle={treemapSubtitle}
          />
        </RouteDonationsReady>

        <ul className="mx-2 py-2 *:py-1">
          {top.map((committee, idx) => (
            <li
              key={committee.name}
              className="flex w-full items-center justify-between text-sm font-semibold"
            >
              <div className="flex items-center overflow-x-hidden">
                <RankBadge rank={idx + 1} />
                <span className="truncate">{committee.name}</span>
              </div>
              <div className="ml-2 flex tabular-nums">
                <span className="lg:mr-1">
                  {formatCountryCurrency(
                    browserBasedLocale,
                    committee.sum,
                    countryConfig,
                  )}
                </span>
                <PercentageHint
                  browserBasedLocale={browserBasedLocale}
                  percentage={committee.pctOfParty}
                />
              </div>
            </li>
          ))}
        </ul>
      </div>
    </ArticleSection>
  );
};
