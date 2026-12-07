"use client";

import type { ReactNode, RefObject } from "react";

import { Features, hasFeature } from "@donationwatch/core/utils/features";
import { clientSha1 } from "@donationwatch/core/utils/hash";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@donationwatch/ui/components/dialog";
import { cn } from "@donationwatch/ui/lib/utils";
import { Frown, Search, X } from "lucide-react";
import { useLocale } from "next-intl";
import { useRouter } from "next/navigation";
import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { PartyDot } from "@/components/parties/party-dot";
import {
  useParties,
  useRequiredCountryConfig,
} from "@/components/providers/country-provider";
import { useDonorNames } from "@/hooks/use-api";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";

import type { SearchCursor, SearchGroup, SearchItem } from "./search-engine";

import { useGlobalSearch } from "./global-search";
import {
  buildSearchGroups,
  getSelectedItem,
  INITIAL_SEARCH_CURSOR,
  moveCursorNext,
  moveCursorPrevious,
} from "./search-engine";

interface SearchPanelState {
  query: string;
  groups: SearchGroup[];
  cursor: SearchCursor;
}

interface SearchPanelActions {
  setQuery: (query: string) => void;
  selectItem: (item: SearchItem) => void;
  handleKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  close: () => void;
}

interface SearchPanelMeta {
  inputRef: RefObject<HTMLInputElement | null>;
}

interface SearchPanelContextValue {
  state: SearchPanelState;
  actions: SearchPanelActions;
  meta: SearchPanelMeta;
}

const SearchPanelContext = createContext<SearchPanelContextValue | null>(null);

function useSearchPanel(): SearchPanelContextValue {
  const ctx = use(SearchPanelContext);
  if (!ctx) {
    throw new Error("useSearchPanel must be used within SearchPanel.Provider");
  }
  return ctx;
}

export const SearchDialog = () => {
  const t = useTranslations("search");
  const {
    state: { isOpen },
    actions: { close },
  } = useGlobalSearch();

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <DialogContent
        className="h-full max-h-[90vh] w-full overflow-hidden p-0 lg:max-w-225"
        showCloseButton={false}
        data-testid="search-dialog"
      >
        <DialogHeader className="sr-only">
          <DialogTitle>{t("filter_description")}</DialogTitle>
        </DialogHeader>
        <div className="flex grow flex-col overflow-hidden">
          {isOpen ? (
            <SearchPanel.Provider>
              <SearchPanel.Frame>
                <SearchPanel.Input />
                <SearchPanel.Results />
              </SearchPanel.Frame>
            </SearchPanel.Provider>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
};

function SearchPanelProvider({ children }: { children: ReactNode }) {
  const countryConfig = useRequiredCountryConfig();
  const tSearch = useTranslations("search");
  const locale = useLocale();
  const allParties = useParties();
  const router = useRouter();
  const {
    actions: { close },
  } = useGlobalSearch();

  const [query, setQueryState] = useState("");
  const [cursor, setCursor] = useState<SearchCursor>(INITIAL_SEARCH_CURSOR);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const { data: donorNames, isSuccess } = useDonorNames(countryConfig);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const partiesLabel = tSearch("parties");
  const yearsLabel = tSearch("years");
  const legislativeYearsLabel = tSearch("legislative_years");
  const donorsLabel = tSearch("donors");
  const includeDonors = hasFeature(countryConfig, Features.Donors);

  const groups = useMemo(
    () =>
      buildSearchGroups({
        query,
        parties: allParties,
        years: countryConfig.years,
        legislativeYears: countryConfig.legislativeYears ?? [],
        donors: isSuccess ? donorNames : [],
        includeDonors,
        labels: {
          parties: partiesLabel,
          years: yearsLabel,
          legislativeYears: legislativeYearsLabel,
          donors: donorsLabel,
        },
      }),
    [
      query,
      allParties,
      countryConfig.years,
      countryConfig.legislativeYears,
      isSuccess,
      donorNames,
      includeDonors,
      partiesLabel,
      yearsLabel,
      legislativeYearsLabel,
      donorsLabel,
    ],
  );

  const setQuery = useCallback((nextQuery: string) => {
    setQueryState(nextQuery);
    setCursor(INITIAL_SEARCH_CURSOR);
  }, []);

  const selectItem = useCallback(
    (item: SearchItem) => {
      const navigate = (path: string, scroll?: boolean) => {
        close();
        router.push(`/${locale}/${countryConfig.id}/${path}`, { scroll });
      };

      switch (item.type) {
        case "party": {
          navigate(`party/${item.id}`, true);
          break;
        }
        case "year":
        case "legislative-years": {
          navigate(`${item.id}/overview`, true);
          break;
        }
        case "donor": {
          void clientSha1(item.name).then((donorId) =>
            navigate(`donor/${donorId}`),
          );
          break;
        }
      }
    },
    [close, router, locale, countryConfig.id],
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      switch (e.key) {
        case "ArrowDown":
          e.preventDefault();
          setCursor((current) => moveCursorNext(groups, current));
          break;
        case "ArrowUp":
          e.preventDefault();
          setCursor((current) => moveCursorPrevious(groups, current));
          break;
        case "Enter": {
          e.preventDefault();
          const selected = getSelectedItem(groups, cursor);
          if (selected) {
            selectItem(selected);
          }
          break;
        }
      }
    },
    [groups, cursor, selectItem],
  );

  const value = useMemo<SearchPanelContextValue>(
    () => ({
      state: { query, groups, cursor },
      actions: { setQuery, selectItem, handleKeyDown, close },
      meta: { inputRef },
    }),
    [query, groups, cursor, setQuery, selectItem, handleKeyDown, close],
  );

  return <SearchPanelContext value={value}>{children}</SearchPanelContext>;
}

function SearchPanelFrame({ children }: { children: ReactNode }) {
  return <div className="flex h-full flex-col">{children}</div>;
}

function SearchPanelInput() {
  const t = useTranslations();
  const tSearch = useTranslations("search");
  const {
    state: { query },
    actions: { setQuery, handleKeyDown, close },
    meta: { inputRef },
  } = useSearchPanel();

  return (
    <div className="p-4">
      <div className="flex items-center rounded-sm border px-3 text-neutral-800 dark:border-zinc-800 dark:text-white">
        <Search className="mr-2 h-4 w-4 shrink-0" />
        <input
          role="searchbox"
          aria-label={tSearch("filter_description")}
          ref={inputRef}
          placeholder={tSearch("filter_description")}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={handleKeyDown}
          className="placeholder:text-muted-foreground flex h-11 w-full rounded-md bg-transparent py-3 text-sm outline-hidden disabled:cursor-not-allowed disabled:opacity-50"
        />
        <button
          type="button"
          className="shrink-0 p-2 opacity-75 hover:opacity-100"
          onClick={close}
          title={t("actions.close")}
        >
          <X />
        </button>
      </div>
    </div>
  );
}

function SearchPanelResults() {
  const tSearch = useTranslations("search");
  const {
    state: { groups },
  } = useSearchPanel();

  const hasResults = groups.some((group) => group.items.length > 0);

  return (
    <div role="tree" className="grow overflow-x-hidden overflow-y-auto px-4">
      {hasResults ? (
        groups.map((group, groupIdx) =>
          group.items.length > 0 ? (
            <SearchGroupSection
              key={group.id}
              group={group}
              groupIdx={groupIdx}
            />
          ) : null,
        )
      ) : (
        <SearchEmpty>
          <Frown size={28} className="mb-2" />
          {tSearch("empty")}
        </SearchEmpty>
      )}
    </div>
  );
}

function SearchGroupSection({
  group,
  groupIdx,
}: {
  group: SearchGroup;
  groupIdx: number;
}) {
  const {
    state: { cursor },
    actions: { selectItem },
  } = useSearchPanel();

  return (
    <div role="group" aria-labelledby={`group-${group.id}`}>
      <div
        aria-hidden={true}
        id={`group-${group.id}`}
        className="mb-2 px-4 py-0.5 text-sm font-semibold text-gray-800 dark:text-gray-300"
      >
        {group.title}
      </div>
      <div className="mb-4 flex flex-wrap gap-1">
        {group.items.map((item, itemIdx) => {
          const isSelected =
            groupIdx === cursor.groupIdx && itemIdx === cursor.itemIdx;

          return (
            <button
              role="treeitem"
              aria-selected={isSelected}
              type="button"
              className={cn(
                "inline-block max-w-64 truncate rounded-full px-4 py-2 align-middle hover:bg-gray-200 dark:hover:bg-zinc-800",
                isSelected
                  ? "bg-gray-200 dark:bg-zinc-800"
                  : "bg-gray-50 dark:bg-zinc-900",
              )}
              key={`${item.type}-${item.id}`}
              onClick={() => selectItem(item)}
            >
              <SearchItemContent item={item} />
            </button>
          );
        })}
      </div>
    </div>
  );
}

function SearchItemContent({ item }: { item: SearchItem }) {
  switch (item.type) {
    case "party":
      return <PartyDot party={item.id} />;
    case "year":
    case "legislative-years":
      return <span>{item.id}</span>;
    case "donor":
      return (
        <span className="truncate" title={item.name}>
          {item.name}
        </span>
      );
  }
}

function SearchEmpty({ children }: { children: ReactNode }) {
  return (
    <div
      role="presentation"
      className="flex h-full flex-col items-center justify-center py-6 text-sm text-gray-600 dark:text-gray-300"
    >
      {children}
    </div>
  );
}

const SearchPanel = {
  Provider: SearchPanelProvider,
  Frame: SearchPanelFrame,
  Input: SearchPanelInput,
  Results: SearchPanelResults,
};
