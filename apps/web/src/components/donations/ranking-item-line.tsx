import type { CountryConfig } from "@donationwatch/core/types/country-config";
import type { BrowserBasedLocale } from "@donationwatch/core/utils/locales";
import type { PropsWithChildren } from "react";

import { DonationField } from "@donationwatch/core/types/donation";
import { donationYear } from "@donationwatch/core/utils/date";
import {
  formatCountryCurrency,
  formatTwoDigitDate,
} from "@donationwatch/core/utils/formatter";
import { cn } from "@donationwatch/ui/lib/utils";

export const RankingItemLine = ({
  country,
  className,
  year,
  amount,
  label,
  date,
  children,
  locale,
}: PropsWithChildren<{
  label: string;
  date: string;
  amount: number;
  locale: BrowserBasedLocale;
  country: CountryConfig;
  year: string;
  className?: string;
}>) => {
  const fmtAmount = formatCountryCurrency(locale, amount, country);

  return (
    <section
      aria-label={`${fmtAmount} ${label}`}
      className={cn(
        "border-border flex grow flex-wrap items-center justify-between gap-y-1.5 border-t px-1 py-2 leading-none first:border-t-0 odd:bg-white/5 sm:flex-nowrap sm:gap-y-0 sm:py-1.5 dark:odd:bg-zinc-900/5",
        className,
      )}
    >
      {date !== donationYear({ [DonationField.Date]: date }) ? (
        <time
          dateTime={date}
          className="basis-1/2 font-mono sm:mr-2 sm:basis-auto"
        >
          {formatTwoDigitDate(locale, new Date(date))}
        </time>
      ) : (
        <div className="basis-1/2 font-mono sm:mr-2 sm:basis-auto">{year}</div>
      )}
      <div className="order-last flex grow basis-full justify-between overflow-hidden font-semibold sm:order-none sm:basis-auto">
        {children}
      </div>
      <div className="shrink-0 basis-1/2 text-right tabular-nums sm:basis-auto">
        {fmtAmount}
      </div>
    </section>
  );
};
