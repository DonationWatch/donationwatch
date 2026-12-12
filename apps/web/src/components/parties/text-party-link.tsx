import type { ReceiverId } from "@donationwatch/core/types/donation";
import type { ConstLocale } from "@donationwatch/core/utils/locales";

import { PartyDot } from "@/components/parties/party-dot";
import { PartyLink } from "@/components/parties/party-link";

export const TextPartyLink = ({
  party: partyId,
  locale,
}: {
  party: ReceiverId;
  locale: ConstLocale;
}) => {
  return (
    <PartyLink
      className="inline-flex px-0.5 align-bottom"
      party={partyId}
      locale={locale}
    >
      <PartyDot party={partyId} />
    </PartyLink>
  );
};
