import type { DonationId } from "@donationwatch/core/utils/entity-id";
import type { BrowserBasedLocale } from "@donationwatch/core/utils/locales";

import { isYearOnlyDate } from "@donationwatch/core/utils/date";
import { formatTwoDigitDate } from "@donationwatch/core/utils/formatter";
import { cn } from "@donationwatch/ui/lib/utils";

import { DonationPageLink } from "@/components/donations/donation-id";

/** A donation date in compact form; year-only dates stay as the year. */
export const DonationShortDate = ({
  date,
  locale,
}: {
  date: string;
  locale: BrowserBasedLocale;
}) => (
  <time dateTime={date}>
    {isYearOnlyDate(date) ? date : formatTwoDigitDate(locale, new Date(date))}
  </time>
);

/** The leading cell of a donation row: page link, then the compact date. */
export const DonationDateWithLink = ({
  id,
  date,
  locale,
  className,
}: {
  id: DonationId;
  date: string;
  locale: BrowserBasedLocale;
  className?: string;
}) => (
  <span className={cn("flex items-center gap-1", className)}>
    <DonationPageLink id={id} />
    <DonationShortDate date={date} locale={locale} />
  </span>
);
