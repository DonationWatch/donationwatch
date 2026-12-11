"use client";

import { useRouteDonationsContext } from "@/components/donations/route-donations-context";
import { DonationHistoryTable } from "@/components/table/donation-history-table";

interface YearsChangesTableProps {
  title: string;
  tocTitle: string;
  description: string;
}

export const YearsChangesTable = ({
  title,
  tocTitle,
  description,
}: YearsChangesTableProps) => {
  const {
    state: { donations, activeYears },
  } = useRouteDonationsContext();

  return (
    <DonationHistoryTable
      years={activeYears}
      partiesIds={[]}
      donations={donations}
      title={title}
      tocTitle={tocTitle}
      description={description}
      titleId={"sec-years-changes"}
      titleAs={"h1"}
    />
  );
};
