import type { ComponentProps } from "react";

import { cn } from "@donationwatch/ui/lib/utils";

/**
 * A page title on the left and its actions (e.g. `EntityActionsMenu`) on the
 * right. Put the title first and the actions last; long titles wrap.
 */
export const TitleRow = ({ className, ...props }: ComponentProps<"div">) => (
  <div
    className={cn(
      "flex items-start justify-between gap-2 *:first:min-w-0",
      className,
    )}
    {...props}
  />
);
