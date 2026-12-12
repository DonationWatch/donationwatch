import { Server } from "lucide-react";
import { useLocale } from "next-intl";

import { AppLink } from "@/components/app-link";
import { SidebarTriggerButtons } from "@/components/layout/sidebar-trigger-buttons";
import { GlobalSearchHeaderTrigger } from "@/components/search/global-search";
import { useClientTranslations } from "@/hooks/use-client-translations";

import { LangSwitch } from "./lang-switch";

const EnterpriseApiButton = () => {
  const locale = useLocale();
  const t = useClientTranslations();
  const label = t("navigation.enterprise");

  return (
    <AppLink
      href={`/${locale}/enterprise`}
      aria-label={label}
      title={label}
      className="bg-primary-700 hover:bg-primary-500 flex size-10 shrink-0 items-center justify-center rounded-full p-1 font-semibold text-white"
    >
      <Server />
    </AppLink>
  );
};

export const StickyHeader = () => {
  return (
    <div className="sticky top-0 z-20 lg:-mx-16">
      <header className="pointer-events-none absolute top-0 right-0 left-0 flex shrink-0 border-b border-transparent dark:text-white">
        <div className="flex grow justify-between px-2 pt-4 lg:px-4 lg:pt-6">
          <div>
            <div className="pointer-events-auto flex items-center gap-1 rounded-full border border-zinc-200 bg-white/80 p-1 shadow-sm backdrop-blur-md lg:flex-col dark:border-zinc-700/60 dark:bg-zinc-800/80 dark:shadow-md">
              <SidebarTriggerButtons />
            </div>
          </div>

          <div className="pointer-events-auto flex items-center gap-2">
            <div className="flex items-center gap-1 rounded-full border border-zinc-200 bg-white/80 p-1 shadow-sm backdrop-blur-md lg:flex-col dark:border-zinc-700/60 dark:bg-zinc-800/80 dark:shadow-md">
              <EnterpriseApiButton />
              <LangSwitch />
              <GlobalSearchHeaderTrigger />
            </div>
          </div>
        </div>
      </header>
    </div>
  );
};
