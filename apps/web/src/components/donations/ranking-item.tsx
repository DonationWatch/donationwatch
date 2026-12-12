"use client";

import type { CountryConfig } from "@donationwatch/core/types/country-config";
import type { PropsWithChildren, ReactNode } from "react";

import { formatCountryCurrency } from "@donationwatch/core/utils/formatter";
import { ChevronRight } from "lucide-react";
import { createContext, use, useId, useState } from "react";

import { RankBadge } from "@/components/donations/rank-badge";
import { PercentageHint } from "@/components/percentage-hint";
import { useBrowserBasedLocale } from "@/hooks/use-browser-based-locale";

export { RankBadge };

export type RankingItemKey = string | number;

export interface RankingListState {
  expandedKeys: ReadonlySet<RankingItemKey>;
}

export interface RankingListActions {
  toggleExpanded: (key: RankingItemKey) => void;
}

export interface RankingListContextValue {
  state: RankingListState;
  actions: RankingListActions;
}

const RankingListContext = createContext<RankingListContextValue | null>(null);

function useRankingListContext(): RankingListContextValue {
  const ctx = use(RankingListContext);
  if (!ctx) {
    throw new Error(
      "RankingItem.Root must be used within RankingList.Provider",
    );
  }
  return ctx;
}

/**
 * Owns which items of one ranking list are expanded, keyed by `itemKey`.
 * It renders no DOM, so the state survives when a virtualized list unmounts
 * a row.
 */
const RankingListProvider = ({
  onToggleExpanded,
  children,
}: PropsWithChildren<{
  /** Runs before the state changes, e.g. to re-measure a virtualized row. */
  onToggleExpanded?: (key: RankingItemKey) => void;
}>) => {
  const [expandedKeys, setExpandedKeys] = useState<ReadonlySet<RankingItemKey>>(
    () => new Set(),
  );

  const toggleExpanded = (key: RankingItemKey) => {
    onToggleExpanded?.(key);
    setExpandedKeys((prev) => {
      const next = new Set(prev);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  };

  return (
    <RankingListContext
      value={{ state: { expandedKeys }, actions: { toggleExpanded } }}
    >
      {children}
    </RankingListContext>
  );
};

export const RankingList = {
  Provider: RankingListProvider,
};

export interface RankingItemState {
  id: string;
  rank: number;
  expanded: boolean;
}

export interface RankingItemActions {
  toggleExpanded: () => void;
}

export interface RankingItemContextValue {
  state: RankingItemState;
  actions: RankingItemActions;
}

const RankingItemContext = createContext<RankingItemContextValue | null>(null);

function useRankingItemContext(): RankingItemContextValue {
  const ctx = use(RankingItemContext);
  if (!ctx) {
    throw new Error(
      "RankingItem subcomponents must be used within RankingItem.Root",
    );
  }
  return ctx;
}

const RankingItemRoot = ({
  rank,
  itemKey,
  children,
}: PropsWithChildren<{
  rank: number;
  /** Identifies this item in the surrounding `RankingList.Provider`. */
  itemKey: RankingItemKey;
}>) => {
  const id = useId();
  const {
    state: { expandedKeys },
    actions: { toggleExpanded },
  } = useRankingListContext();
  const expanded = expandedKeys.has(itemKey);

  return (
    <RankingItemContext
      value={{
        state: { id, rank, expanded },
        actions: { toggleExpanded: () => toggleExpanded(itemKey) },
      }}
    >
      <section
        className="min-w-0 grow overflow-x-hidden"
        data-testid="ranking-item"
        aria-labelledby={`${id}-head`}
      >
        {children}
      </section>
    </RankingItemContext>
  );
};

const RankingItemHeader = ({ children }: PropsWithChildren) => {
  const {
    state: { expanded },
  } = useRankingItemContext();

  return (
    <div
      className={`flex items-center justify-between rounded-sm text-left text-sm font-semibold ${
        expanded ? "bg-zinc-50/5" : ""
      }`}
    >
      {children}
    </div>
  );
};

const RankingItemTrigger = ({ children }: PropsWithChildren) => {
  const {
    state: { id, expanded },
    actions: { toggleExpanded },
  } = useRankingItemContext();

  return (
    <button
      type="button"
      id={`${id}-head`}
      className="flex min-w-0 grow cursor-pointer items-center justify-between overflow-x-hidden text-left"
      aria-expanded={expanded}
      aria-controls={`${id}-detail`}
      onClick={toggleExpanded}
    >
      <span className="shrink-0 p-1">
        <ChevronRight size={16} className={expanded ? "rotate-90" : ""} />
      </span>
      {children}
    </button>
  );
};

const RankingItemRankedContent = ({ children }: PropsWithChildren) => {
  const {
    state: { rank },
  } = useRankingItemContext();

  return (
    <span className="flex min-w-0 grow items-center overflow-x-hidden py-1">
      <RankBadge rank={rank} />
      {children}
    </span>
  );
};

const RankingItemUnrankedContent = ({ children }: PropsWithChildren) => {
  return (
    <span className="flex min-w-0 grow items-center overflow-x-hidden py-1.25">
      {children}
    </span>
  );
};

const RankingItemRight = ({ children }: PropsWithChildren) => {
  return <span className="ml-2 flex shrink-0 tabular-nums">{children}</span>;
};

const RankingItemCurrencyRight = ({
  amount,
  sum,
  country,
}: {
  amount: number;
  sum: number;
  country: CountryConfig;
}) => {
  const browserBasedLocale = useBrowserBasedLocale();

  return (
    <RankingItemRight>
      <span className="lg:mr-1">
        {formatCountryCurrency(browserBasedLocale, amount, country)}
      </span>
      <PercentageHint
        browserBasedLocale={browserBasedLocale}
        percentage={amount / sum}
      />
    </RankingItemRight>
  );
};

const RankingItemDetail = ({ children }: PropsWithChildren) => {
  const {
    state: { id, expanded },
  } = useRankingItemContext();

  return (
    <div
      data-testid="ranking-item-detail"
      id={`${id}-detail`}
      className={`${expanded ? "" : "hidden"} py-2 text-sm lg:pr-3 lg:pl-9`}
    >
      {expanded ? children : null}
    </div>
  );
};

export const RankingItem = {
  Root: RankingItemRoot,
  Header: RankingItemHeader,
  Trigger: RankingItemTrigger,
  RankedContent: RankingItemRankedContent,
  UnrankedContent: RankingItemUnrankedContent,
  Right: RankingItemRight,
  CurrencyRight: RankingItemCurrencyRight,
  Detail: RankingItemDetail,
};

export const CurrencyRankingItem = ({
  amount,
  country,
  rank,
  sum,
  children,
  detail,
  itemKey,
  openAction,
}: PropsWithChildren<{
  amount: number;
  rank: number;
  sum: number;
  detail?: ReactNode;
  country: CountryConfig;
  itemKey: RankingItemKey;
  openAction?: ReactNode;
}>) => {
  return (
    <RankingItem.Root rank={rank} itemKey={itemKey}>
      <RankingItem.Header>
        <RankingItem.Trigger>
          <RankingItem.RankedContent>{children}</RankingItem.RankedContent>
          <RankingItem.CurrencyRight
            amount={amount}
            sum={sum}
            country={country}
          />
        </RankingItem.Trigger>
        {openAction ?? null}
      </RankingItem.Header>
      <RankingItem.Detail>{detail}</RankingItem.Detail>
    </RankingItem.Root>
  );
};

export const UnrankedRankingItem = ({
  rank,
  children,
  detail,
  itemKey,
}: PropsWithChildren<{
  rank: number;
  detail?: ReactNode;
  itemKey: RankingItemKey;
}>) => {
  return (
    <RankingItem.Root rank={rank} itemKey={itemKey}>
      <RankingItem.Header>
        <RankingItem.Trigger>
          <RankingItem.UnrankedContent>{children}</RankingItem.UnrankedContent>
        </RankingItem.Trigger>
      </RankingItem.Header>
      <RankingItem.Detail>{detail}</RankingItem.Detail>
    </RankingItem.Root>
  );
};
