"use client";

import type { CountryConfig } from "@donationwatch/core/types/country-config";
import type { PropsWithChildren, ReactNode } from "react";

import { formatCountryCurrency } from "@donationwatch/core/utils/formatter";
import { ChevronRight } from "lucide-react";
import { createContext, use, useId } from "react";

import { RankBadge } from "@/components/donations/rank-badge";
import { PercentageHint } from "@/components/percentage-hint";
import { useBrowserBasedLocale } from "@/hooks/use-browser-based-locale";

export { RankBadge };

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
  expanded,
  onToggleExpanded,
  children,
}: PropsWithChildren<{
  rank: number;
  expanded: boolean;
  onToggleExpanded: (expanded: boolean) => void;
}>) => {
  const id = useId();

  return (
    <RankingItemContext
      value={{
        state: { id, rank, expanded },
        actions: { toggleExpanded: () => onToggleExpanded(!expanded) },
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
  expanded,
  onToggleExpanded,
  openAction,
}: PropsWithChildren<{
  amount: number;
  rank: number;
  sum: number;
  detail?: ReactNode;
  country: CountryConfig;
  expanded: boolean;
  onToggleExpanded: (expanded: boolean) => void;
  openAction?: ReactNode;
}>) => {
  return (
    <RankingItem.Root
      rank={rank}
      expanded={expanded}
      onToggleExpanded={onToggleExpanded}
    >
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
  expanded,
  onToggleExpanded,
}: PropsWithChildren<{
  rank: number;
  detail?: ReactNode;
  expanded: boolean;
  onToggleExpanded: (expanded: boolean) => void;
}>) => {
  return (
    <RankingItem.Root
      rank={rank}
      expanded={expanded}
      onToggleExpanded={onToggleExpanded}
    >
      <RankingItem.Header>
        <RankingItem.Trigger>
          <RankingItem.UnrankedContent>{children}</RankingItem.UnrankedContent>
        </RankingItem.Trigger>
      </RankingItem.Header>
      <RankingItem.Detail>{detail}</RankingItem.Detail>
    </RankingItem.Root>
  );
};
