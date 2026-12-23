import type { Messages } from "next-intl";

type Namespace = keyof Messages;

/**
 * Namespaces that only Server Components read (via `getTranslations`). They
 * never reach the browser: `useClientTranslations` does not type-check them
 * and `ScopedIntl` does not accept them.
 */
export const SERVER_ONLY_NAMESPACES = [
  "root",
  "about",
  "privacy",
  "fun",
  "imprint",
  "transparency",
  "page_title",
  "other_countries",
  "thanks",
  "export",
  "compare_parties_page",
  "per_year",
  "per_year_party",
  "enterprise",
  "donation",
] as const satisfies readonly Namespace[];

/**
 * Namespaces the root `[locale]/layout.tsx` delivers to every page (navigation,
 * sidebar, footer, search, countries list).
 */
export const LAYOUT_NAMESPACES = [
  "navigation",
  "sidebar",
  "search",
  "common",
  "sort",
  "footer",
  "header",
  "actions",
  "countries",
  "ref_countries",
  "data",
  "detect_country",
  "copyright",
  "description",
  "title",
  "sum",
  "donation_count",
  "average",
  "donations_by_party",
  "donations_per_year",
  "party_donations",
  "more",
  "data_since",
  "view_party",
  "faq",
  "over_min_public_amount",
  "over_min_party_total",
  "over_threshold",
  "prelim_data",
  "donor_dialog",
  "filter",
  "old_data_warning",
] as const satisfies readonly Namespace[];

/**
 * Namespaces `CountryScope` delivers on top of the root layout, for the
 * donation filters and the global search.
 */
export const COUNTRY_SCOPE_NAMESPACES = [
  "donation_type",
  "donor_type",
] as const satisfies readonly Namespace[];

type ServerOnlyNamespace = (typeof SERVER_ONLY_NAMESPACES)[number];
type LayoutNamespace = (typeof LAYOUT_NAMESPACES)[number];

/** The messages a Client Component can read through `useClientTranslations`. */
export type ClientMessages = Omit<Messages, ServerOnlyNamespace>;

/** A namespace `ScopedIntl` can deliver. */
export type ClientNamespace = keyof ClientMessages;

export type LayoutMessages = Pick<Messages, LayoutNamespace>;

/**
 * Returns the requested namespaces of `messages`, without the ones an outer
 * provider already delivers (`inherited`).
 */
export function scopeMessages<M extends object>(
  messages: M,
  namespaces: readonly string[],
  { inherited = [] }: { inherited?: readonly string[] } = {},
): Partial<M> {
  const skip = new Set(inherited);
  const scoped: Partial<M> = {};

  for (const namespace of namespaces) {
    if (skip.has(namespace) || !Object.hasOwn(messages, namespace)) continue;
    const key = namespace as keyof M;
    scoped[key] = messages[key];
  }

  return scoped;
}
