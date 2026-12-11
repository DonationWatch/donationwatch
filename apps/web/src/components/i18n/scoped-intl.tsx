import type { ConstLocale } from "@donationwatch/core/utils/locales";
import type { PropsWithChildren } from "react";

import { getMessages } from "next-intl/server";

import type { ClientNamespace, LayoutMessages } from "@/i18n/scoped-messages";

import { ScopedClientIntlProvider } from "@/components/i18n/scoped-provider";
import {
  COUNTRY_SCOPE_NAMESPACES,
  LAYOUT_NAMESPACES,
  scopeMessages,
} from "@/i18n/scoped-messages";

const COUNTRY_INHERITED_NAMESPACES = [
  ...LAYOUT_NAMESPACES,
  ...COUNTRY_SCOPE_NAMESPACES,
];

/** The messages the root layout delivers to every page. */
export async function getLayoutMessages(
  locale: ConstLocale,
): Promise<LayoutMessages> {
  const messages = await getMessages({ locale });
  return scopeMessages(messages, LAYOUT_NAMESPACES) as LayoutMessages;
}

interface ScopedIntlProps extends PropsWithChildren {
  locale: ConstLocale;
  /** Namespaces an outer layout already delivers are left out. */
  namespaces: readonly ClientNamespace[];
}

async function scopedProvider(
  { locale, namespaces, children }: ScopedIntlProps,
  inherited: readonly ClientNamespace[],
) {
  const messages = await getMessages({ locale });
  const scoped = scopeMessages(messages, namespaces, { inherited });

  if (Object.keys(scoped).length === 0) {
    return children;
  }

  return (
    <ScopedClientIntlProvider messages={scoped}>
      {children}
    </ScopedClientIntlProvider>
  );
}

/**
 * Delivers extra message namespaces to the Client Components inside, on top of
 * the ones the root layout delivers. Use `CountryScopedIntl` below
 * `CountryScope`.
 */
export async function ScopedIntl(props: ScopedIntlProps) {
  return scopedProvider(props, LAYOUT_NAMESPACES);
}

/**
 * `ScopedIntl` for a route below `CountryScope`, which already delivers the
 * country scope namespaces.
 */
export async function CountryScopedIntl(props: ScopedIntlProps) {
  return scopedProvider(props, COUNTRY_INHERITED_NAMESPACES);
}
