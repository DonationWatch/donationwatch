"use client";

import type { ReactNode } from "react";

import { ArticleSection } from "@/components/layout/article";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";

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

export const InterestsSection = {
  Provider: InterestsProvider,
  Frame: InterestsSectionFrame,
  Intro: PartyInterestsIntro,
  Chart: PartyInterestsChart,
  LoadingChart: PartyInterestsLoadingChart,
  Findings: PartyInterestsFindings,
};
