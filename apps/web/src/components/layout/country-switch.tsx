"use client";
import type { TrackedCountry } from "@donationwatch/core/types/country";
import type { PropsWithChildren, ReactNode, RefObject } from "react";

import { COUNTRY_CODES } from "@donationwatch/core/utils/countries";
import { Button } from "@donationwatch/ui/components/button";
import { PageLogo } from "@donationwatch/ui/components/page-logo";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@donationwatch/ui/components/popover";
import { useLocale } from "next-intl";
import { useRouter } from "next/navigation";
import {
  createContext,
  use,
  useCallback,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";

import { AppLink } from "@/components/app-link";
import { createLucideSpriteIcon } from "@/components/icons/lucide-sprite-icon";
import { useOptionalCountryConfig } from "@/components/providers/country-provider";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";
import { countryFlags } from "@/utils/country-flags";

import type { CountryListItem, CountryRegion } from "./country-regions";

import {
  COUNTRY_REGION_LABEL_KEY,
  COUNTRY_REGION_ORDER,
  getSortedCountries,
  groupCountriesByRegion,
} from "./country-regions";

const ChevronDown = createLucideSpriteIcon("chevron-down");
const Globe = createLucideSpriteIcon("globe");
const Search = createLucideSpriteIcon("search");

/**
 * The country the current page is scoped to (`CountryScope`): every
 * `[country]` route, and country-free pages such as a donation page.
 */
const useActiveCountry = (): TrackedCountry | undefined =>
  useOptionalCountryConfig()?.id;

export const CountryFlag = ({
  country,
  className = "h-3.5 w-5",
}: {
  country: TrackedCountry;
  className?: string;
}) => (
  /* eslint-disable-next-line @next/next/no-img-element */
  <img
    className={`shrink-0 rounded-xs object-cover ring-1 ring-black/10 dark:ring-white/15 ${className}`}
    src={countryFlags[country]}
    alt=""
    aria-hidden={true}
  />
);

export const RootLink = ({
  className,
  children,
}: PropsWithChildren<{
  className?: string;
}>) => {
  const t = useTranslations();
  const locale = useLocale();
  const activeCountry = useActiveCountry();

  const rootHref = activeCountry ? `/${locale}/${activeCountry}` : `/${locale}`;

  return (
    <AppLink
      title={t("header.home")}
      href={rootHref}
      className={
        "bg-primary-700 hover:bg-primary-500 flex size-8 shrink-0 items-center justify-center font-semibold text-white " +
        (className ?? "")
      }
    >
      {children}
    </AppLink>
  );
};

// ---------------------------------------------------------------------------
// Compound Component Context (state / actions / meta)
// ---------------------------------------------------------------------------

interface CountrySwitchState {
  open: boolean;
  query: string;
  activeCountry: TrackedCountry | undefined;
  highlightedCountry: TrackedCountry | null;
  filteredCount: number;
  byRegion: Record<CountryRegion, CountryListItem[]>;
}

interface CountrySwitchActions {
  setOpen: (open: boolean) => void;
  setQuery: (query: string) => void;
  stepHighlight: (delta: -1 | 1) => void;
  highlightFirst: () => void;
  close: () => void;
  focusSearch: () => void;
  navigateToCountry: (countryId: TrackedCountry) => void;
}

interface CountrySwitchMeta {
  locale: string;
  listboxId: string;
  optionIdPrefix: string;
  searchInputRef: RefObject<HTMLInputElement | null>;
  regionsContainerRef: RefObject<HTMLDivElement | null>;
}

interface CountrySwitchContextValue {
  state: CountrySwitchState;
  actions: CountrySwitchActions;
  meta: CountrySwitchMeta;
}

const CountrySwitchContext = createContext<CountrySwitchContextValue | null>(
  null,
);

function useCountrySwitch(): CountrySwitchContextValue {
  const ctx = use(CountrySwitchContext);
  if (!ctx) {
    throw new Error(
      "CountrySwitch compound components must be used within CountrySwitch.Provider",
    );
  }
  return ctx;
}

function CountrySwitchProvider({ children }: { children: ReactNode }) {
  const [open, setOpenState] = useState(false);
  const [query, setQueryState] = useState("");
  const [rawHighlighted, setRawHighlighted] = useState<TrackedCountry | null>(
    null,
  );
  const locale = useLocale();
  const router = useRouter();
  const tCountries = useTranslations("countries");
  const activeCountry = useActiveCountry();
  const listboxId = useId();
  const optionIdPrefix = useId();
  const searchInputRef = useRef<HTMLInputElement>(null);
  const regionsContainerRef = useRef<HTMLDivElement>(null);

  const countries = useMemo(
    () => getSortedCountries(locale, tCountries),
    [locale, tCountries],
  );

  const { orderedIds, filteredCount, byRegion } = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    const filtered = normalizedQuery
      ? countries.filter(
          (c) =>
            c.name.toLowerCase().includes(normalizedQuery) ||
            c.code.toLowerCase().includes(normalizedQuery),
        )
      : countries;

    const grouped = groupCountriesByRegion(filtered);
    const ordered = COUNTRY_REGION_ORDER.flatMap((region) =>
      grouped[region].map((c) => c.id),
    );

    return {
      orderedIds: ordered,
      filteredCount: ordered.length,
      byRegion: grouped,
    };
  }, [countries, query]);

  // Keep the highlighted country valid whenever the filtered list changes.
  // When searching, auto-highlight the first match so Enter immediately works.
  const highlightedCountry: TrackedCountry | null =
    rawHighlighted && orderedIds.includes(rawHighlighted)
      ? rawHighlighted
      : query.trim().length > 0
        ? (orderedIds[0] ?? null)
        : null;

  const setOpen = useCallback((next: boolean) => {
    setOpenState(next);
    if (!next) {
      setQueryState("");
      setRawHighlighted(null);
    }
  }, []);

  const setQuery = useCallback((next: string) => {
    setQueryState(next);
    setRawHighlighted(null);
  }, []);

  const close = useCallback(() => setOpen(false), [setOpen]);

  const focusSearch = useCallback(() => {
    searchInputRef.current?.focus();
  }, []);

  const scrollOptionIntoView = useCallback((countryId: TrackedCountry) => {
    const el = regionsContainerRef.current?.querySelector<HTMLElement>(
      `[data-country-item="${countryId}"]`,
    );
    el?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, []);

  const highlightFirst = useCallback(() => {
    const first = orderedIds[0];
    if (!first) return;
    setRawHighlighted(first);
    scrollOptionIntoView(first);
  }, [orderedIds, scrollOptionIntoView]);

  const stepHighlight = useCallback(
    (delta: -1 | 1) => {
      if (orderedIds.length === 0) return;

      const currentIndex = highlightedCountry
        ? orderedIds.indexOf(highlightedCountry)
        : -1;

      const nextIndex =
        currentIndex === -1
          ? delta === 1
            ? 0
            : orderedIds.length - 1
          : (currentIndex + delta + orderedIds.length) % orderedIds.length;

      const nextId = orderedIds[nextIndex];
      if (!nextId) return;
      setRawHighlighted(nextId);
      scrollOptionIntoView(nextId);
    },
    [highlightedCountry, orderedIds, scrollOptionIntoView],
  );

  const navigateToCountry = useCallback(
    (countryId: TrackedCountry) => {
      close();
      router.push(`/${locale}/${countryId}`);
    },
    [close, locale, router],
  );

  const value = useMemo<CountrySwitchContextValue>(
    () => ({
      state: {
        open,
        query,
        activeCountry,
        highlightedCountry,
        filteredCount,
        byRegion,
      },
      actions: {
        setOpen,
        setQuery,
        stepHighlight,
        highlightFirst,
        close,
        focusSearch,
        navigateToCountry,
      },
      meta: {
        locale,
        listboxId,
        optionIdPrefix,
        searchInputRef,
        regionsContainerRef,
      },
    }),
    [
      open,
      query,
      activeCountry,
      highlightedCountry,
      filteredCount,
      byRegion,
      setOpen,
      setQuery,
      stepHighlight,
      highlightFirst,
      close,
      focusSearch,
      navigateToCountry,
      locale,
      listboxId,
      optionIdPrefix,
    ],
  );

  return (
    <CountrySwitchContext value={value}>
      <Popover open={open} onOpenChange={setOpen}>
        {children}
      </Popover>
    </CountrySwitchContext>
  );
}

function CountrySwitchTrigger() {
  const t = useTranslations();
  const tSidebar = useTranslations("sidebar");
  const {
    state: { open, activeCountry },
    actions: { setOpen, focusSearch, highlightFirst },
  } = useCountrySwitch();

  const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (!open) {
        setOpen(true);
        requestAnimationFrame(() => {
          focusSearch();
          highlightFirst();
        });
      } else {
        focusSearch();
        highlightFirst();
      }
    }
  };

  return (
    <PopoverTrigger
      render={
        <button
          type="button"
          title={t("header.country_selection")}
          onKeyDown={handleKeyDown}
          className="focus-visible:ring-ring group flex w-full cursor-pointer items-center rounded-sm text-left outline-none focus-visible:ring-2"
        />
      }
    >
      <div className="grow overflow-hidden leading-none">
        <div className="truncate text-xs">DonationWatch</div>
        <div className="truncate font-semibold">
          {activeCountry
            ? t(`countries.${COUNTRY_CODES[activeCountry]}`)
            : tSidebar("all_countries")}
        </div>
      </div>
      <ChevronDown
        className="shrink-0 rotate-0 transition-transform duration-200 group-data-[popup-open]:rotate-180"
        size={18}
      />
    </PopoverTrigger>
  );
}

function CountrySwitchContent({ children }: { children: ReactNode }) {
  const t = useTranslations();
  const {
    meta: { regionsContainerRef },
  } = useCountrySwitch();

  // A callback ref, not an effect: the popup mounts through a portal one
  // render after `open` flips, so an effect keyed on `open` sees a null ref.
  const attachWheelGuard = useCallback(
    (popup: HTMLDivElement | null) => {
      if (!popup) return;

      const handleWheel = (event: WheelEvent) => {
        const scrollEl = regionsContainerRef.current;
        if (
          !scrollEl ||
          !(event.target instanceof Node) ||
          !scrollEl.contains(event.target) ||
          scrollEl.scrollHeight <= scrollEl.clientHeight
        ) {
          event.preventDefault();
          return;
        }

        const atTop = scrollEl.scrollTop <= 0 && event.deltaY < 0;
        const atBottom =
          scrollEl.scrollTop + scrollEl.clientHeight >=
            scrollEl.scrollHeight - 1 && event.deltaY > 0;
        if (atTop || atBottom) {
          event.preventDefault();
        }
      };

      popup.addEventListener("wheel", handleWheel, { passive: false });
      return () => popup.removeEventListener("wheel", handleWheel);
    },
    [regionsContainerRef],
  );

  return (
    <PopoverContent
      ref={attachWheelGuard}
      aria-label={t("header.country_selection")}
      align="start"
      alignOffset={-40}
      sideOffset={8}
      className="w-[min(calc(100vw-2rem),680px)] overscroll-contain p-0"
    >
      {children}
    </PopoverContent>
  );
}

function CountrySwitchHeader({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2 border-b border-zinc-200 p-3 dark:border-zinc-700">
      {children}
    </div>
  );
}

function CountrySwitchSearchInput() {
  const inputId = useId();
  const tSidebar = useTranslations("sidebar");
  const {
    state: { open, query, highlightedCountry, filteredCount },
    actions: { setQuery, stepHighlight, navigateToCountry },
    meta: { searchInputRef, listboxId, optionIdPrefix },
  } = useCountrySwitch();

  const hasOptions = filteredCount > 0;

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      stepHighlight(1);
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      stepHighlight(-1);
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      if (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) {
        return;
      }
      if (highlightedCountry) {
        navigateToCountry(highlightedCountry);
      }
    }
  };

  return (
    <div className="focus-within:border-ring focus-within:ring-ring/30 flex grow items-center rounded-md border border-zinc-200 px-3 transition-colors focus-within:ring-2 dark:border-zinc-700">
      <label htmlFor={inputId} className="sr-only">
        {tSidebar("filter_countries")}
      </label>
      <Search className="mr-2 size-4 shrink-0" />
      <input
        id={inputId}
        ref={searchInputRef}
        role="combobox"
        aria-expanded={open && hasOptions}
        aria-controls={hasOptions ? listboxId : undefined}
        aria-autocomplete="list"
        aria-activedescendant={
          highlightedCountry
            ? `${optionIdPrefix}-${highlightedCountry}`
            : undefined
        }
        type="text"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={tSidebar("filter_countries")}
        className="placeholder:text-muted-foreground flex h-8 w-full rounded-md bg-transparent py-1.5 text-sm outline-hidden disabled:cursor-not-allowed disabled:opacity-50"
      />
    </div>
  );
}

function CountrySwitchAllCountriesButton() {
  const tSidebar = useTranslations("sidebar");
  const {
    state: { activeCountry },
    actions: { close },
    meta: { locale },
  } = useCountrySwitch();

  return (
    <Button
      variant={activeCountry ? "ghost" : "secondary"}
      size="lg"
      nativeButton={false}
      render={
        <AppLink
          href={`/${locale}`}
          aria-current={!activeCountry ? "page" : undefined}
          onClick={close}
        />
      }
    >
      <Globe />
      <span>{tSidebar("all_countries")}</span>
    </Button>
  );
}

function CountrySwitchItem({ country }: { country: CountryListItem }) {
  const {
    state: { activeCountry, highlightedCountry },
    actions: { close },
    meta: { locale, optionIdPrefix },
  } = useCountrySwitch();
  const isActive = activeCountry === country.id;
  const isHighlighted = highlightedCountry === country.id;

  return (
    <li role="presentation">
      <AppLink
        id={`${optionIdPrefix}-${country.id}`}
        role="option"
        aria-selected={isHighlighted}
        data-country-item={country.id}
        title={country.name}
        href={`/${locale}/${country.id}`}
        aria-current={isActive ? "page" : undefined}
        tabIndex={-1}
        onClick={close}
        className={`flex items-center gap-2 rounded-sm px-2 py-1.5 text-sm transition-colors outline-none ${
          isActive
            ? "bg-primary-100/60 text-primary-700 dark:bg-primary-900/30 dark:text-primary-400 font-semibold"
            : ""
        } ${
          isHighlighted
            ? "ring-ring/50 bg-zinc-100 ring-1 dark:bg-zinc-800"
            : "hover:bg-zinc-100 dark:hover:bg-zinc-800"
        }`}
      >
        <CountryFlag country={country.id} />
        <span className="truncate">{country.name}</span>
      </AppLink>
    </li>
  );
}

function CountrySwitchRegionSection({
  region,
  listClassName = "space-y-0.5",
  listStyle,
}: {
  region: CountryRegion;
  listClassName?: string;
  listStyle?: React.CSSProperties;
}) {
  const headingId = useId();
  const tSidebar = useTranslations("sidebar");
  const {
    state: { byRegion },
  } = useCountrySwitch();
  const countries = byRegion[region];

  if (countries.length === 0) return null;

  return (
    <div className="space-y-2" role="group" aria-labelledby={headingId}>
      <div id={headingId} className="px-2 text-xs font-semibold">
        {tSidebar(COUNTRY_REGION_LABEL_KEY[region])}
      </div>
      <ul role="presentation" className={listClassName} style={listStyle}>
        {countries.map((country) => (
          <CountrySwitchItem key={country.id} country={country} />
        ))}
      </ul>
    </div>
  );
}

function CountrySwitchRegions() {
  const tSidebar = useTranslations("sidebar");
  const {
    state: { filteredCount, byRegion },
    meta: { regionsContainerRef, listboxId },
  } = useCountrySwitch();

  const hasEurope = byRegion.europe.length > 0;
  const hasOtherRegions =
    byRegion.americas.length > 0 || byRegion.africa_asia_oceania.length > 0;
  const europeRows = Math.max(6, Math.ceil(byRegion.europe.length / 3));

  // Always mounted, so a screen reader announces the text when it appears.
  const emptyStatus = (
    <div role="status" className="sr-only">
      {filteredCount === 0 ? tSidebar("no_countries_found") : ""}
    </div>
  );

  if (filteredCount === 0) {
    return (
      <>
        {emptyStatus}
        <div
          aria-hidden={true}
          className="text-muted-foreground flex h-72 max-h-[65vh] items-center justify-center p-6 text-center text-sm md:h-64"
        >
          {tSidebar("no_countries_found")}
        </div>
      </>
    );
  }

  return (
    <>
      {emptyStatus}
      <div
        id={listboxId}
        ref={regionsContainerRef}
        role="listbox"
        className={`grid h-72 max-h-[65vh] grid-cols-1 content-start gap-4 overflow-y-auto overscroll-contain p-3 md:h-64 ${
          hasEurope && hasOtherRegions ? "md:grid-cols-[3fr_1fr]" : ""
        }`}
      >
        <CountrySwitchRegionSection
          region="europe"
          listClassName="grid grid-cols-1 gap-x-3 gap-y-0.5 sm:grid-cols-2 md:grid-flow-col md:grid-cols-3 md:grid-rows-[repeat(var(--europe-rows),minmax(0,auto))]"
          listStyle={
            {
              "--europe-rows": europeRows,
            } as React.CSSProperties
          }
        />

        {hasOtherRegions && (
          <div
            className={`space-y-4 ${
              hasEurope
                ? "border-t border-zinc-200 pt-3 md:border-t-0 md:border-l md:pt-0 md:pl-4 dark:border-zinc-700"
                : ""
            }`}
          >
            <CountrySwitchRegionSection region="americas" />
            <CountrySwitchRegionSection region="africa_asia_oceania" />
          </div>
        )}
      </div>
    </>
  );
}

const CountrySwitchRoot = () => (
  <div className="flex w-full items-center gap-2">
    <RootLink className="rounded-sm">
      <PageLogo size={24} />
    </RootLink>
    <div className="relative min-w-0 grow text-left">
      <CountrySwitchProvider>
        <CountrySwitchTrigger />
        <CountrySwitchContent>
          <CountrySwitchHeader>
            <CountrySwitchSearchInput />
            <CountrySwitchAllCountriesButton />
          </CountrySwitchHeader>
          <CountrySwitchRegions />
        </CountrySwitchContent>
      </CountrySwitchProvider>
    </div>
  </div>
);

export const CountrySwitch = Object.assign(CountrySwitchRoot, {
  Provider: CountrySwitchProvider,
  Trigger: CountrySwitchTrigger,
  Content: CountrySwitchContent,
  Header: CountrySwitchHeader,
  SearchInput: CountrySwitchSearchInput,
  AllCountriesButton: CountrySwitchAllCountriesButton,
  Regions: CountrySwitchRegions,
});
