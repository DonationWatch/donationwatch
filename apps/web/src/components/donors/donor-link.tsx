"use client";

import type { PropsWithChildren } from "react";

import { donorIdFor } from "@donationwatch/core/utils/entity-id";
import { cn } from "@donationwatch/ui/lib/utils";
import { useLocale } from "next-intl";

import { AppLink } from "@/components/app-link";
import { DonorName } from "@/components/donors/donor-name";
import { useRequiredCountryConfig } from "@/components/providers/country-provider";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";
import { donorPath } from "@/utils/entity-routes";

export const DonorLink = ({
  children,
  donor,
  className,
}: PropsWithChildren<{
  donor: string;
  className?: string;
}>) => {
  const country = useRequiredCountryConfig();
  const t = useTranslations();
  const locale = useLocale();

  if (!donor)
    return <span className={cn("font-semibold", className)}>{donor}</span>;

  return (
    <AppLink
      href={donorPath(locale, country.id, donorIdFor(country, donor))}
      rel={"nofollow"}
      className={cn(
        "hover:text-primary-700 dark:hover:text-primary-400 font-medium",
        className,
      )}
      title={t("donor_dialog.title")}
    >
      {children ?? <DonorName donor={donor} />}
    </AppLink>
  );
};
