import type { CountryConfig } from "@donationwatch/core/types/country-config";

import { getMostRecent } from "@donationwatch/data/loader/most-recent";
import { historyEntryDonationId } from "@donationwatch/data/queries/get-history";

import { DonationHistoryItem } from "@/components/donations/donation-history-item";

export const HistoryComponent = async ({
  country,
}: {
  country: CountryConfig;
}) => {
  const history = await getMostRecent(country.id);

  return (
    <ul className="@container">
      {history.map((entry) => (
        <DonationHistoryItem
          key={entry.id}
          donationId={historyEntryDonationId(country, entry)}
          amount={entry.amount}
          party={entry.party}
          donor={entry.donor}
          date={entry.date}
          originalReceiver={entry.originalReceiver}
        />
      ))}
    </ul>
  );
};
