"use client";

import { RouteDonationsBoundary } from "@/components/donations/route-donations-boundary";
import {
  ArticleSectionTitle,
  ArticleSectionWrapper,
} from "@/components/layout/article";
import Loading from "@/components/loading/loading";
import { DonationHistoryTable } from "@/components/table/donation-history-table";
import { useYearsRouteDonations } from "@/hooks/use-route-donations";

interface YearsChangesClientPageProps {
  years: string[];
  title: string;
  summary: string;
}

export const YearsChangesClientPage = ({
  years,
  title,
  summary,
}: YearsChangesClientPageProps) => {
  const { donations, activeYears, pendingStatus, resetFilters } =
    useYearsRouteDonations(years);

  return (
    <ArticleSectionWrapper id={"sec-years-changes"}>
      {pendingStatus !== "ready" ? (
        <>
          <ArticleSectionTitle
            as={"h1"}
            id={"sec-years-changes"}
            title={title}
          />
          <p className="mb-6">{summary}</p>
        </>
      ) : null}
      <RouteDonationsBoundary
        status={pendingStatus}
        onResetFilters={resetFilters}
        loadingFallback={<Loading heightClass="h-[80vh]" />}
      >
        <DonationHistoryTable
          years={activeYears}
          partiesIds={[]}
          donations={donations}
          title={title}
          description={summary}
          titleId={"sec-years-changes"}
          titleAs={"h1"}
        />
      </RouteDonationsBoundary>
    </ArticleSectionWrapper>
  );
};
