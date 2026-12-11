"use client";

import type { Donation } from "@donationwatch/core/types/donation";
import type { DonorInterestMap } from "@donationwatch/core/types/interests";
import type { ReactNode } from "react";

import { useMemo } from "react";

import { ArticleSection } from "@/components/layout/article";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";

import type { InterestsScope } from "./interests-context";

import { InterestsProvider } from "./interests-context";
import {
  PartyInterestsChart,
  PartyInterestsLoadingChart,
} from "./party-interests-chart";
import {
  PartyInterestsFindings,
  PartyInterestsIntro,
} from "./party-interests-text";

const SECTION_ID = "sec-party-interests";

const InterestsSectionFrame = ({ children }: { children: ReactNode }) => {
  const t = useTranslations("party.interests");

  return (
    <ArticleSection id={SECTION_ID} title={t("title")}>
      <div className="mb-8 flex min-w-0 flex-col gap-4">{children}</div>
    </ArticleSection>
  );
};

interface YearsInterestsSectionProps {
  years: string[];
  donations: readonly Donation[];
  donorInterests: DonorInterestMap;
}

/** Displays the Industries & Lobby Groups breakdown across all parties for a selected year range. */
export const YearsInterestsSection = ({
  years,
  donations,
  donorInterests,
}: YearsInterestsSectionProps) => {
  const scope = useMemo<InterestsScope>(
    () => ({ kind: "years", years }),
    [years],
  );

  return (
    <InterestsSection.Provider
      scope={scope}
      donations={donations}
      donorInterests={donorInterests}
    >
      <InterestsSection.Frame>
        <InterestsSection.Intro />
        <InterestsSection.Chart />
        <InterestsSection.Findings />
      </InterestsSection.Frame>
    </InterestsSection.Provider>
  );
};

export const InterestsSection = {
  Provider: InterestsProvider,
  Frame: InterestsSectionFrame,
  Intro: PartyInterestsIntro,
  Chart: PartyInterestsChart,
  LoadingChart: PartyInterestsLoadingChart,
  Findings: PartyInterestsFindings,
};
