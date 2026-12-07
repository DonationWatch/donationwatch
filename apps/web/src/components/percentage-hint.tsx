import type { BrowserBasedLocale } from "@donationwatch/core/utils/locales";

import { formatPercentFormat } from "@donationwatch/core/utils/formatter";

export const PercentageHint = ({
  browserBasedLocale,
  percentage,
}: {
  browserBasedLocale: BrowserBasedLocale;
  percentage: number;
}) => {
  return (
    <span className="text-muted-foreground hidden w-14 text-right tabular-nums lg:block">
      ({formatPercentFormat(browserBasedLocale, percentage)})
    </span>
  );
};
