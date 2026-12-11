"use client";

import type { Donation } from "@donationwatch/core/types/donation";
import type { PartyYearSums } from "@donationwatch/core/utils/party-weight";

import { DonationField } from "@donationwatch/core/types/donation";
import { getDonorName, isUnnamedDonor } from "@donationwatch/core/utils/donor";
import { summarizePartyWeight } from "@donationwatch/core/utils/party-weight";

import { PartyWeightCard } from "@/components/donors/party-weight-card";
import { ArticleSection } from "@/components/layout/article";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";

const SECTION_ID = "sec-donor-party-weight";

/** Share of each party's yearly disclosed donations that came from this donor. */
export const DonorPartyWeight = ({
  donations,
  partyYearSums,
}: {
  donations: Donation[];
  partyYearSums: PartyYearSums;
}) => {
  const t = useTranslations("donor.party_weight");
  const tCommon = useTranslations("common");
  const rawName = donations[0]?.[DonationField.DonorName] ?? "";
  // Anonymous and pooled donations are many donors, not one
  const summary = isUnnamedDonor(rawName)
    ? undefined
    : summarizePartyWeight(donations, partyYearSums);

  if (!summary) return null;

  const donorName = getDonorName(rawName, tCommon);

  return (
    <ArticleSection
      id={SECTION_ID}
      title={t("title", { donor: donorName })}
      tocTitle={t("toc_title")}
    >
      <div className="mb-8 flex min-w-0 flex-col gap-6">
        <p>{t("intro", { donor: donorName })}</p>
        <PartyWeightCard.Provider summary={summary} donorName={donorName}>
          <PartyWeightCard.Frame>
            <PartyWeightCard.Chart>
              <PartyWeightCard.Legend />
              <PartyWeightCard.Grid />
            </PartyWeightCard.Chart>
            <PartyWeightCard.Peak />
          </PartyWeightCard.Frame>
        </PartyWeightCard.Provider>
      </div>
    </ArticleSection>
  );
};
