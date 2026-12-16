import type { ReceiverId } from "@donationwatch/core/types/donation";

import { PartyField } from "@donationwatch/core/types/party";
import { cn } from "@donationwatch/ui/lib/utils";

import { PartyColorDot } from "@/components/parties/party-color-dot";
import { usePartiesMap } from "@/components/providers/country-provider";

export const PartyDot = ({
  party,
  nameClassName,
  className = "",
}: {
  party: ReceiverId;
  className?: string;
  nameClassName?: string;
}) => {
  const partiesMap = usePartiesMap();

  return (
    <span className={cn("flex items-center font-medium", className)}>
      <PartyColorDot
        color={partiesMap[party][PartyField.Color]}
        className="mr-2"
      />
      <span className={cn(nameClassName)}>
        {partiesMap[party][PartyField.Short]}
      </span>
    </span>
  );
};
