import type { ComponentProps } from "react";

import { cn } from "@donationwatch/ui/lib/utils";

import { AppLink } from "@/components/app-link";

/** The prose link look, for the rare control that is not a link. */
export const textLinkClassName =
  "text-primary-700 dark:text-primary-400 underline hover:no-underline";

/** A link in running text to another page of the site. */
export const TextLink = ({
  className,
  ...props
}: ComponentProps<typeof AppLink>) => (
  <AppLink className={cn(textLinkClassName, className)} {...props} />
);

/** A link in running text to another site; opens in a new tab. */
export const ExternalTextLink = ({
  className,
  rel = "noopener noreferrer",
  ...props
}: Omit<ComponentProps<"a">, "target">) => (
  <a
    target="_blank"
    rel={rel}
    className={cn(textLinkClassName, className)}
    {...props}
  />
);

/**
 * A same-tab `<a>` in running text for hrefs the router does not own:
 * `mailto:` addresses and raw data URLs.
 */
export const TextAnchor = ({ className, ...props }: ComponentProps<"a">) => (
  <a className={cn(textLinkClassName, className)} {...props} />
);
