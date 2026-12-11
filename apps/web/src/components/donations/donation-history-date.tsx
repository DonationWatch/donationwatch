"use client";
import { dateDiffInDays, isYearOnlyDate } from "@donationwatch/core/utils/date";
import {
  formatDonationDate,
  formatRelativeDate,
} from "@donationwatch/core/utils/formatter";
import { useState, useSyncExternalStore } from "react";

import { useBrowserBasedLocale } from "@/hooks/use-browser-based-locale";

const subscribeToNothing = () => () => {};

export const DonationHistoryDate = ({ date }: { date: string }) => {
  const [now] = useState(() => Date.now());
  // Pages are pre-rendered at build time, so "N days ago" from the server's
  // clock would mismatch on hydration: show it only once hydrated.
  const isHydrated = useSyncExternalStore(
    subscribeToNothing,
    () => true,
    () => false,
  );
  const browserBasedLocale = useBrowserBasedLocale();

  if (isYearOnlyDate(date))
    return <div className="shrink-0 text-sm">{date}</div>;

  // `dateDiffInDays` compares local calendar days, so read the donation's
  // calendar date as local midnight instead of UTC midnight.
  const [year, month, day] = date.split("-").map(Number);
  const dateDiff = dateDiffInDays(
    new Date(now),
    new Date(year, (month ?? 1) - 1, day ?? 1),
  );

  return (
    <div className="shrink-0 text-sm">
      <time dateTime={date}>
        {formatDonationDate(browserBasedLocale, date)}
      </time>

      {isHydrated && dateDiff !== 0 ? (
        <span className="hidden lg:inline">
          &nbsp;({formatRelativeDate(browserBasedLocale, dateDiff, "days")})
        </span>
      ) : null}
    </div>
  );
};
