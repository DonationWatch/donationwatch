import type { ComponentProps } from "react";

// oxlint-disable-next-line no-restricted-imports -- the one place that wraps it
import Link from "next/link";

/**
 * The site's link to one of its own pages: `next/link` without viewport
 * prefetch. A prefetch is a `?_rsc=` request that runs the Worker and that
 * the edge cache cannot share, and a page can hold hundreds of links. Pass
 * `prefetch` to turn it back on for one link.
 */
export const AppLink = ({
  prefetch = false,
  ...props
}: ComponentProps<typeof Link>) => <Link prefetch={prefetch} {...props} />;
