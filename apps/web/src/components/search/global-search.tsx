"use client";

import type { ReactNode } from "react";

import dynamic from "next/dynamic";
import { createContext, use, useCallback, useMemo, useState } from "react";

import { createLucideSpriteIcon } from "@/components/icons/lucide-sprite-icon";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";
import { useHasEverOpened } from "@/hooks/use-has-ever-opened";

const Search = createLucideSpriteIcon("search");

const loadSearchDialog = () => import("./search-dialog");

const LazySearchDialog = dynamic(
  () => loadSearchDialog().then((mod) => mod.SearchDialog),
  { ssr: false },
);

export interface GlobalSearchState {
  isOpen: boolean;
  shouldMountDialog: boolean;
}

export interface GlobalSearchActions {
  open: () => void;
  close: () => void;
  prefetch: () => void;
}

export interface GlobalSearchContextValue {
  state: GlobalSearchState;
  actions: GlobalSearchActions;
}

export const GlobalSearchContext =
  createContext<GlobalSearchContextValue | null>(null);

export function useGlobalSearch(): GlobalSearchContextValue {
  const ctx = use(GlobalSearchContext);
  if (!ctx) {
    throw new Error(
      "useGlobalSearch must be used within GlobalSearch.Provider",
    );
  }
  return ctx;
}

export function useOptionalGlobalSearch(): GlobalSearchContextValue | null {
  return use(GlobalSearchContext);
}

export function GlobalSearchProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [hasPrefetched, setHasPrefetched] = useState(false);
  const hasEverOpened = useHasEverOpened(isOpen);

  const open = useCallback(() => {
    setIsOpen(true);
  }, []);

  const close = useCallback(() => {
    setIsOpen(false);
  }, []);

  const prefetch = useCallback(() => {
    void loadSearchDialog();
    setHasPrefetched(true);
  }, []);

  const shouldMountDialog = hasEverOpened || hasPrefetched;

  const value = useMemo<GlobalSearchContextValue>(
    () => ({
      state: { isOpen, shouldMountDialog },
      actions: { open, close, prefetch },
    }),
    [isOpen, shouldMountDialog, open, close, prefetch],
  );

  return <GlobalSearchContext value={value}>{children}</GlobalSearchContext>;
}

export function GlobalSearchDialog() {
  const {
    state: { shouldMountDialog },
  } = useGlobalSearch();

  if (!shouldMountDialog) return null;

  return <LazySearchDialog />;
}

export function GlobalSearchHeaderTrigger() {
  const t = useTranslations("search");
  const ctx = useOptionalGlobalSearch();

  if (!ctx) return null;

  const {
    actions: { open, prefetch },
  } = ctx;

  return (
    <button
      type="button"
      className="flex size-10 cursor-pointer items-center justify-center rounded-full p-1 hover:bg-neutral-600/10 dark:text-zinc-200 dark:hover:bg-white/10"
      onClick={open}
      onMouseEnter={prefetch}
      onFocus={prefetch}
      aria-label={t("filter_description")}
      title={t("filter")}
    >
      <Search size={18} />
    </button>
  );
}

export function GlobalSearchSidebarTrigger() {
  const {
    actions: { open, prefetch },
  } = useGlobalSearch();
  const t = useTranslations("search");

  return (
    <div className="p-1">
      <button
        type="button"
        title={t("filter_description")}
        onClick={open}
        onMouseEnter={prefetch}
        onFocus={prefetch}
        className="flex w-full cursor-pointer items-center gap-2 rounded-full border border-neutral-200 p-2 text-sm leading-none hover:bg-white dark:border-zinc-800 dark:hover:bg-zinc-800"
      >
        <Search size={16} />
        <span>{t("filter")}</span>
      </button>
    </div>
  );
}

export const GlobalSearch = {
  Provider: GlobalSearchProvider,
  Dialog: GlobalSearchDialog,
  HeaderTrigger: GlobalSearchHeaderTrigger,
  SidebarTrigger: GlobalSearchSidebarTrigger,
};
