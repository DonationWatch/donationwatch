"use client";
import {
  CONST_LOCALES,
  DEFAULT_LOCALE,
} from "@donationwatch/core/utils/locales";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@donationwatch/ui/components/dropdown-menu";
import { Languages } from "lucide-react";
import { usePathname } from "next/navigation";

import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";

const languagesInTheirLanguage: Record<(typeof CONST_LOCALES)[number], string> =
  {
    en: "English",
    de: "Deutsch",
    nl: "Nederlands",
    cs: "Čeština",
    lv: "Latviešu",
    et: "Eesti",
    hr: "Hrvatski",
    no: "Norsk",
    uk: "Українська",
    fr: "Français",
    pt: "Português",
    it: "Italiano",
  };

const sortedLocales = CONST_LOCALES.toSorted((a, b) => {
  if (a === DEFAULT_LOCALE) return -1;
  if (b === DEFAULT_LOCALE) return 1;
  return languagesInTheirLanguage[a].localeCompare(
    languagesInTheirLanguage[b],
    "en",
  );
});

export const LangSwitch = () => {
  const t = useTranslations();
  const pathname = usePathname();

  const [activeLocale, ...path] = pathname.substring(1).split("/");

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        render={
          <button
            aria-label={t("header.language_selection")}
            title={t("header.language_selection")}
            className="group flex size-10 cursor-pointer items-center justify-center rounded-full p-1 hover:bg-zinc-600/10 dark:text-zinc-200 dark:hover:bg-white/10"
          >
            <Languages size={18} />
          </button>
        }
      />
      <DropdownMenuContent className="w-56" align="start">
        <DropdownMenuGroup>
          <DropdownMenuLabel>
            {t("header.language_selection")}
          </DropdownMenuLabel>
          {sortedLocales.map((lang) => (
            <DropdownMenuItem
              key={lang}
              render={
                <a
                  href={`/${[lang, ...path].join("/")}`}
                  className={`group flex w-full cursor-pointer items-center rounded-sm px-4 py-4 text-zinc-900 hover:bg-black/10 sm:py-2 dark:hover:bg-white/10 ${
                    activeLocale === lang
                      ? "text-primary-700 dark:text-primary-400 font-bold"
                      : "dark:text-zinc-100"
                  } data-active:bg-black/10 dark:data-active:bg-white/10`}
                />
              }
            >
              {languagesInTheirLanguage[lang]}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
