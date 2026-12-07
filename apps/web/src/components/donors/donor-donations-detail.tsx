"use client";
import type { Donation, ReceiverId } from "@donationwatch/core/types/donation";

import { DonationField } from "@donationwatch/core/types/donation";
import { donationIdFor } from "@donationwatch/core/utils/entity-id";
import { useLocale } from "next-intl";
import { useEffect } from "react";

import { RankingItemLine } from "@/components/donations/ranking-item-line";
import { PartyDot } from "@/components/parties/party-dot";
import { PartyLink } from "@/components/parties/party-link";
import { useRequiredCountryConfig } from "@/components/providers/country-provider";
import { useBrowserBasedLocale } from "@/hooks/use-browser-based-locale";

export const DonorDonationsDetail = ({
  donor,
  onVisibleChanged,
}: {
  donor: {
    sum: number;
    name: string;
    donations: { party: ReceiverId; donation: Donation }[];
  };
  onVisibleChanged?: () => void;
}) => {
  const country = useRequiredCountryConfig();
  const locale = useLocale();
  const browserBasedLocale = useBrowserBasedLocale();

  useEffect(() => {
    onVisibleChanged?.();
    return () => {
      onVisibleChanged?.();
    };
  }, [onVisibleChanged]);

  return donor.donations.toReversed().map(({ party, donation }) => {
    const donationId = donationIdFor(country, donation);
    return (
      <RankingItemLine
        // `#txn_…` anchors (e.g. from the donation page) highlight the row
        id={donationId}
        donationId={donationId}
        className="target:bg-primary-100 dark:target:bg-primary-900/40 scroll-mt-24"
        label={party}
        key={donation[DonationField.Id]}
        date={donation[DonationField.Date]}
        amount={donation[DonationField.Amount]}
        locale={browserBasedLocale}
        country={country}
      >
        <PartyLink party={party} locale={locale}>
          <PartyDot party={party} />
        </PartyLink>
      </RankingItemLine>
    );
  });
};
