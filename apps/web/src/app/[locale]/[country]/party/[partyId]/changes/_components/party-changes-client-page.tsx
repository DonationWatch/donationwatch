"use client";

import type { Party } from "@donationwatch/core/types/party";

import { PartyDonationHistory } from "@/components/donations/party-donation-history";
import { RouteDonationsBoundary } from "@/components/donations/route-donations-boundary";
import {
  ArticleSectionColumn,
  ArticleSectionOneColumns,
  ArticleSectionTitle,
  ArticleSectionWrapper,
} from "@/components/layout/article";
import Loading from "@/components/loading/loading";
import { usePartyRouteDonations } from "@/hooks/use-route-donations";

interface PartyChangesClientPageProps {
  party: Party;
  title: string;
  summary: string;
}

export const PartyChangesClientPage = ({
  party,
  title,
  summary,
}: PartyChangesClientPageProps) => {
  const { donations, pendingStatus, resetFilters } =
    usePartyRouteDonations(party);

  return (
    <ArticleSectionWrapper id={"sec-party-changes"}>
      <ArticleSectionOneColumns>
        <ArticleSectionColumn>
          {pendingStatus !== "ready" ? (
            <>
              <ArticleSectionTitle id={"sec-party-changes"} title={title} />
              <p className="mb-6">{summary}</p>
            </>
          ) : null}
          <RouteDonationsBoundary
            status={pendingStatus}
            onResetFilters={resetFilters}
            loadingFallback={<Loading heightClass="h-[80vh]" />}
          >
            <PartyDonationHistory
              party={party}
              donations={donations}
              title={title}
              description={summary}
              titleId={"sec-party-changes"}
            />
          </RouteDonationsBoundary>
        </ArticleSectionColumn>
      </ArticleSectionOneColumns>
    </ArticleSectionWrapper>
  );
};
