import type { NamespaceKeys, NestedKeyOf, createTranslator } from "next-intl";

// eslint-disable-next-line no-restricted-imports -- the one typed wrapper around it
import { useTranslations as useNextIntlTranslations } from "next-intl";

import type { ClientMessages } from "@/i18n/scoped-messages";

/**
 * `useTranslations` limited to the namespaces that can reach the browser
 * (`ClientMessages`). The root layout and `ScopedIntl` deliver them.
 */
export function useClientTranslations<
  NestedKey extends NamespaceKeys<ClientMessages, NestedKeyOf<ClientMessages>> =
    never,
>(
  namespace?: NestedKey,
): ReturnType<typeof createTranslator<ClientMessages, NestedKey>> {
  return useNextIntlTranslations(namespace);
}
