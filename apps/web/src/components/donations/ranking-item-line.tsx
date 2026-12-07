import type { CountryConfig } from "@donationwatch/core/types/country-config";
import type { DonationId } from "@donationwatch/core/utils/entity-id";
import type { BrowserBasedLocale } from "@donationwatch/core/utils/locales";
import type { PropsWithChildren } from "react";

import { formatCountryCurrency } from "@donationwatch/core/utils/formatter";
import { cn } from "@donationwatch/ui/lib/utils";

import { DonationDateWithLink } from "@/components/donations/donation-short-date";

export const RankingItemLine = ({
  id,
  donationId,
  country,
  className,
  amount,
  label,
  date,
  children,
  locale,
}: PropsWithChildren<{
  id?: string;
  /** the donation's page is linked in front of the row */
  donationId: DonationId;
  label: string;
  date: string;
  amount: number;
  locale: BrowserBasedLocale;
  country: CountryConfig;
  className?: string;
}>) => {
  const fmtAmount = formatCountryCurrency(locale, amount, country);

  return (
    <section
      id={id}
      aria-label={`${fmtAmount} ${label}`}
      className={cn(
        "border-border flex grow flex-wrap items-center justify-between gap-y-1.5 border-t px-1 py-2 leading-none first:border-t-0 odd:bg-white/5 sm:flex-nowrap sm:gap-y-0 sm:py-1.5 dark:odd:bg-zinc-900/5",
        className,
      )}
    >
      <DonationDateWithLink
        id={donationId}
        date={date}
        locale={locale}
        className="basis-1/2 font-mono sm:mr-2 sm:basis-auto"
      />
      <div className="order-last flex grow basis-full justify-between overflow-hidden font-semibold sm:order-none sm:basis-auto">
        {children}
      </div>
      <div className="shrink-0 basis-1/2 text-right tabular-nums sm:basis-auto">
        {fmtAmount}
      </div>
    </section>
  );
};
