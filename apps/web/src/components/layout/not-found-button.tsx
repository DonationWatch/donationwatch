"use client";
import type { TrackedCountry } from "@donationwatch/core/types/country";

import { COUNTRIES } from "@donationwatch/core/utils/countries";
import { usePathname } from "next/navigation";

import { AppLink } from "@/components/app-link";

export const NotFoundButton = () => {
  const pathname = usePathname();

  const [lang, country] = pathname.substring(1).split("/");

  const url =
    lang && COUNTRIES.has(country as TrackedCountry)
      ? `/${lang}/${country}`
      : lang
        ? `/${lang}`
        : "/";

  return (
    <AppLink
      className="bg-primary-600 hover:bg-primary-700 dark:bg-primary-800 inline-block rounded-sm px-4 py-2 text-center text-white"
      href={url}
    >
      Return Home
    </AppLink>
  );
};
