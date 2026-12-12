"use client";
import type { ReceiverId } from "@donationwatch/core/types/donation";
import type { ConstLocale } from "@donationwatch/core/utils/locales";
import type { PropsWithChildren } from "react";

import { PartyField } from "@donationwatch/core/types/party";
import { cn } from "@donationwatch/ui/lib/utils";

import { AppLink } from "@/components/app-link";
import {
  useParty,
  useRequiredCountryConfig,
} from "@/components/providers/country-provider";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";
import { partyPath } from "@/utils/entity-routes";

export const PartyLink = ({
  locale,
  party: partyId,
  className,
  children,
}: PropsWithChildren<{
  party: ReceiverId;
  locale: ConstLocale;
  className?: string;
}>) => {
  const t = useTranslations();
  const country = useRequiredCountryConfig();
  const party = useParty(partyId);

  return (
    <AppLink
      href={partyPath(locale, country.id, partyId, "donors")}
      className={cn(
        "hover:text-primary-700 dark:hover:text-primary-400 flex items-center rounded-sm font-medium",
        className,
      )}
      title={t("view_party", {
        party: party[PartyField.Short],
      })}
    >
      {children}
    </AppLink>
  );
};
