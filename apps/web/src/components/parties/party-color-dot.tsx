import { cn } from "@donationwatch/ui/lib/utils";

/**
 * The colored party dot without any data lookup, so Server Components outside
 * a `CountryProvider` (e.g. the cross-country root page) can render it too.
 */
export const PartyColorDot = ({
  color,
  className,
}: {
  color: string;
  className?: string;
}) => (
  <span
    aria-hidden="true"
    className={cn(
      "inline-block size-2 shrink-0 rounded-full border border-solid border-transparent dark:border-zinc-600",
      className,
    )}
    style={{ backgroundColor: color }}
  />
);
