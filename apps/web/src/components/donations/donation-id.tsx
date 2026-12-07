"use client";

import type { DonationId } from "@donationwatch/core/utils/entity-id";

import { ReceiptText } from "lucide-react";
import { useLocale } from "next-intl";
import Link from "next/link";

import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";
import { donationPath } from "@/utils/entity-routes";

/** Icon link to a donation's page, placed in front of a donation row. */
export const DonationPageLink = ({ id }: { id: DonationId }) => {
  const t = useTranslations("common");
  const locale = useLocale();
  return (
    <Link
      prefetch={false}
      rel="nofollow"
      href={donationPath(locale, id)}
      // negative margins keep the row height and align the icon with the row edge
      className="hover:text-primary-700 dark:hover:text-primary-400 -my-1 -ml-1 inline-flex shrink-0 items-center justify-center rounded p-1 text-zinc-500 dark:text-zinc-400"
      aria-label={t("open_donation")}
      title={t("open_donation")}
    >
      <ReceiptText size={16} aria-hidden />
    </Link>
  );
};
