"use client";

import type { Donation } from "@donationwatch/core/types/donation";

import { DonationField } from "@donationwatch/core/types/donation";
import { getDonorName } from "@donationwatch/core/utils/donor";

import {
  ArticleSectionColumn,
  ArticleSectionOneColumns,
  ArticleSectionWrapper,
} from "@/components/layout/article";
import { useRequiredCountryConfig } from "@/components/providers/country-provider";
import { DonationHistoryTable } from "@/components/table/donation-history-table";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";

export const DonorDonationTable = ({
  donations,
}: {
  donations: Donation[];
}) => {
  const countryConfig = useRequiredCountryConfig();
  const t = useTranslations();
  const tCommon = useTranslations("common");

  if (!donations || donations.length === 0) {
    return null;
  }

  const donorName = getDonorName(
    donations.at(0)?.[DonationField.DonorName] ?? "",
    tCommon,
  );

  return (
    <ArticleSectionWrapper id={"sec-donor-donations-table"}>
      <ArticleSectionOneColumns>
        <ArticleSectionColumn>
          <DonationHistoryTable
            readonlyDonor={true}
            donations={donations}
            years={countryConfig.years}
            partiesIds={[]}
            title={t("changes.title")}
            description={t("donor.table", {
              donor: donorName,
            })}
            titleId={"sec-donor-donations-table"}
          />
        </ArticleSectionColumn>
      </ArticleSectionOneColumns>
    </ArticleSectionWrapper>
  );
};
