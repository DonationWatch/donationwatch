"use client";

import type { Donation } from "@donationwatch/core/types/donation";
import type { DonationId } from "@donationwatch/core/utils/entity-id";

import { DonationField } from "@donationwatch/core/types/donation";
import { donationIdFor, parseId } from "@donationwatch/core/utils/entity-id";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";

import { DonorDonationsDetail } from "@/components/donors/donor-donations-detail";
import { useRequiredCountryConfig } from "@/components/providers/country-provider";

const subscribeToHash = (onChange: () => void) => {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
};

/** The canonical `txn_` id in the URL hash (`#txn_…`), if any. */
const useHashDonationId = (): DonationId | null => {
  const hash = useSyncExternalStore(
    subscribeToHash,
    () => window.location.hash,
    () => "",
  );
  return parseId(decodeURIComponent(hash.slice(1)), "txn")?.canonical ?? null;
};

/**
 * Shows the donation named by a `#txn_…` hash (e.g. a link back from the
 * donation page) at the top of the donor page, highlighted. The donor's
 * table below is virtualized, so its rows can't be anchor targets.
 */
export const DonorLinkedDonation = ({
  donations,
}: {
  donations: Donation[];
}) => {
  const country = useRequiredCountryConfig();
  const donationId = useHashDonationId();
  const [element, setElement] = useState<HTMLElement | null>(null);

  const donation = useMemo(
    () =>
      donationId
        ? donations.find((d) => donationIdFor(country, d) === donationId)
        : undefined,
    [country, donations, donationId],
  );

  useEffect(() => {
    element?.scrollIntoView({ block: "center" });
  }, [element]);

  if (!donation) return null;

  return (
    <div
      ref={setElement}
      data-testid="linked-donation"
      className="border-primary-300 bg-primary-50 dark:border-primary-800 dark:bg-primary-900/30 my-4 rounded-md border"
    >
      <DonorDonationsDetail
        donor={{
          name: donation[DonationField.DonorName],
          sum: donation[DonationField.Amount],
          donations: [{ party: donation[DonationField.Receiver], donation }],
        }}
      />
    </div>
  );
};
