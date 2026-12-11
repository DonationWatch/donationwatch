"use client";

import type {
  BrowserBasedLocale,
  ConstLocale,
} from "@donationwatch/core/utils/locales";
import type { Messages } from "next-intl";
import type { PropsWithChildren } from "react";

import { makeBrand } from "@donationwatch/core/utils/brand";
import { SIDENAV_PERSISTENCE_KEY } from "@donationwatch/core/utils/config";
import { SidebarProvider } from "@donationwatch/ui/components/sidebar";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import { createContext, useEffect, useState } from "react";

import type { LayoutMessages } from "@/i18n/scoped-messages";

export const Providers = ({
  children,
  locale,
  messages,
}: PropsWithChildren<{
  locale: ConstLocale;
  messages: LayoutMessages;
}>) => {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            refetchOnMount: false,
            refetchOnReconnect: false,
            refetchOnWindowFocus: false,
            refetchIntervalInBackground: false,
          },
        },
      }),
  );

  return (
    <NextIntlClientProvider
      locale={locale}
      timeZone="UTC"
      messages={messages as unknown as Messages}
    >
      <QueryClientProvider client={queryClient}>
        <AppUIProvider locale={locale}>{children}</AppUIProvider>
      </QueryClientProvider>
    </NextIntlClientProvider>
  );
};

export const BrowserBasedLocaleContext =
  createContext<BrowserBasedLocale | null>(null);

function AppUIProvider({
  children,
  locale,
}: PropsWithChildren<{ locale: ConstLocale }>) {
  // Locale State
  const [browserBasedLocale, setBrowserBasedLocale] =
    useState<BrowserBasedLocale>(() => makeBrand<BrowserBasedLocale>(locale));

  useEffect(() => {
    const navigatorLanguage = navigator.language;
    if (navigatorLanguage.startsWith(locale)) {
      setBrowserBasedLocale(makeBrand<BrowserBasedLocale>(navigatorLanguage));
    }
  }, [locale]);

  // Sidebar Local Storage State
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      const saved = window.localStorage.getItem(SIDENAV_PERSISTENCE_KEY);
      if (saved !== null) {
        return saved === "true";
      }
    }
    return true;
  });
  const [isMounted, setIsMounted] = useState<boolean>(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  useEffect(() => {
    window.localStorage.setItem(SIDENAV_PERSISTENCE_KEY, String(sidebarOpen));
  }, [sidebarOpen]);

  return (
    <BrowserBasedLocaleContext value={browserBasedLocale}>
      <SidebarProvider
        open={sidebarOpen}
        onOpenChange={setSidebarOpen}
        className={!isMounted ? "![&_*]:transition-none" : ""}
      >
        {children}
      </SidebarProvider>
    </BrowserBasedLocaleContext>
  );
}
