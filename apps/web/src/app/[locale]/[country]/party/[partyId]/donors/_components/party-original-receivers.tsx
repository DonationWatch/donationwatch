"use client";

import { PartyField } from "@donationwatch/core/types/party";
import {
  formatCountryCurrency,
  formatNumber,
} from "@donationwatch/core/utils/formatter";

import { RankBadge } from "@/components/donations/ranking-item";
import { ArticleSection } from "@/components/layout/article";
import { usePartyDonations } from "@/components/parties/party-donations-context";
import { PercentageHint } from "@/components/percentage-hint";
import { useRequiredCountryConfig } from "@/components/providers/country-provider";
import { useBrowserBasedLocale } from "@/hooks/use-browser-based-locale";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";

import { PartyViaTreemap } from "./original-receivers/party-via-treemap";
import { usePartyViaSummary } from "./original-receivers/use-party-via-summary";

const SECTION_ID = "sec-party-via-committees";

export const PartyOriginalReceivers = () => {
  const {
    state: { donations },
    meta: { party },
  } = usePartyDonations();
  const countryConfig = useRequiredCountryConfig();
  const browserBasedLocale = useBrowserBasedLocale();
  const tCommittees = useTranslations("party.committees");

  const summary = usePartyViaSummary(party, donations);

  if (!summary.hasViaData) return null;

  const { viaSum, committeeCount, items } = summary;
  const partyName = party[PartyField.Short];
  const topVehicles = items.slice(0, 5);

  const formattedAmount = formatCountryCurrency(
    browserBasedLocale,
    viaSum,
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

        <PartyViaTreemap
          party={party}
          items={items}
          title={tCommittees("treemap.title", { party: partyName })}
          subtitle={tCommittees("treemap.subtitle")}
          height={600}
        />

        <ul className="mx-2 py-2 *:py-1">
          {topVehicles.map((v, idx) => (
            <li
              key={v.name}
              className="flex w-full items-center justify-between text-sm font-semibold"
            >
              <div className="flex items-center overflow-x-hidden">
                <RankBadge rank={idx + 1} />
                <span className="truncate">{v.name}</span>
              </div>
              <div className="ml-2 flex tabular-nums">
                <span className="lg:mr-1">
                  {formatCountryCurrency(
                    browserBasedLocale,
                    v.sum,
                    countryConfig,
                  )}
                </span>
                <PercentageHint
                  browserBasedLocale={browserBasedLocale}
                  percentage={v.pctOfParty}
                />
              </div>
            </li>
          ))}
        </ul>
      </div>
    </ArticleSection>
  );
};
