"use client";

import { isNotNullandNotUndefined } from "@donationwatch/core/utils/array";
import {
  formatCompactCountryCurrency,
  formatNumber,
  formatTwoDigitDate,
} from "@donationwatch/core/utils/formatter";
import { getBuild } from "@donationwatch/data/loader/build";
import { Card } from "@donationwatch/ui/components/card";
import { PageLogo } from "@donationwatch/ui/components/page-logo";
import { cn } from "@donationwatch/ui/lib/utils";
import { Expand, X } from "lucide-react";
import dynamic from "next/dynamic";
import {
  type ComponentProps,
  type PropsWithChildren,
  createContext,
  use,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import { useRequiredCountryConfig } from "@/components/providers/country-provider";
import { useBrowserBasedLocale } from "@/hooks/use-browser-based-locale";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";

const ExpandedCardDialog = dynamic(
  () => import("./expanded-card-dialog").then((mod) => mod.ExpandedCardDialog),
  { ssr: false },
);

type HeadingTag = "h1" | "h2" | "h3" | "h4" | "h5" | "h6";

export interface ExpandableCardState {
  isExpanded: boolean;
}

export interface ExpandableCardActions {
  setIsExpanded: (open: boolean) => void;
  toggleExpanded: () => void;
}

export interface ExpandableCardMeta {
  title?: string;
  inDialog: boolean;
}

export interface ExpandableCardContextValue {
  state: ExpandableCardState;
  actions: ExpandableCardActions;
  meta: ExpandableCardMeta;
}

export const ExpandableCardContext =
  createContext<ExpandableCardContextValue | null>(null);

export function useExpandableCardContext(): ExpandableCardContextValue {
  const ctx = use(ExpandableCardContext);
  if (!ctx) {
    throw new Error(
      "ExpandableCard subcomponents must be used within ExpandableCard.Provider",
    );
  }
  return ctx;
}

const ExpandableCardProvider = ({
  title,
  children,
}: PropsWithChildren<{ title?: string }>) => {
  const [isExpanded, setIsExpanded] = useState(false);

  const toggleExpanded = useCallback(() => {
    setIsExpanded((prev) => !prev);
  }, []);

  return (
    <ExpandableCardContext
      value={{
        state: { isExpanded },
        actions: { setIsExpanded, toggleExpanded },
        meta: { title, inDialog: false },
      }}
    >
      {children}
    </ExpandableCardContext>
  );
};

const ExpandableCardFrame = ({
  className,
  children,
}: PropsWithChildren<{ className?: string }>) => {
  const ctx = useExpandableCardContext();
  const {
    state: { isExpanded },
  } = ctx;
  const frameRef = useRef<HTMLElement>(null);
  const [placeholderHeight, setPlaceholderHeight] = useState<number | null>(
    null,
  );

  useEffect(() => {
    if (isExpanded) return;
    const el = frameRef.current;
    if (!el) return;

    const updateHeight = () => {
      const nextHeight = el.offsetHeight;
      if (nextHeight > 0) {
        setPlaceholderHeight((prev) =>
          prev === nextHeight ? prev : nextHeight,
        );
      }
    };

    updateHeight();
    const observer = new ResizeObserver(updateHeight);
    observer.observe(el);

    return () => {
      observer.disconnect();
    };
  }, [isExpanded]);

  return (
    <>
      <Card
        padding="none"
        style={
          isExpanded && placeholderHeight
            ? { height: `${placeholderHeight}px` }
            : undefined
        }
        render={
          <section
            ref={frameRef}
            className={cn(
              "flex h-full w-full flex-col items-start justify-center in-data-[toc-root]:xl:-mx-6 in-data-[toc-root]:xl:w-[calc(100%+3rem)] in-data-[toc-root]:2xl:-mx-12 in-data-[toc-root]:2xl:w-[calc(100%+6rem)]",
              className,
            )}
          />
        }
      >
        {isExpanded ? (
          <div
            aria-hidden="true"
            className="h-full w-full animate-pulse rounded-xs bg-zinc-100/60 dark:bg-zinc-800/40"
          />
        ) : (
          <div className="flex h-full w-full flex-col p-0.5">
            <div className="flex min-h-0 w-full flex-1 flex-col">
              {children}
            </div>
          </div>
        )}
      </Card>
      {isExpanded ? (
        <ExpandedCardDialog>
          <ExpandableCardContext
            value={{ ...ctx, meta: { ...ctx.meta, inDialog: true } }}
          >
            <div className="flex min-h-0 flex-1 flex-col p-0.5">
              <div className="flex min-h-0 w-full flex-1 flex-col">
                {children}
              </div>
            </div>
          </ExpandableCardContext>
        </ExpandedCardDialog>
      ) : null}
    </>
  );
};

const ExpandableCardHeader = ({
  title: titleProp,
  tocTitle,
  subtitle,
  description,
  titleId,
  titleAs = "h2",
  children,
}: PropsWithChildren<{
  title?: string;
  tocTitle?: string;
  subtitle?: string;
  description?: string;
  titleId?: string;
  titleAs?: HeadingTag;
}>) => {
  const {
    meta: { inDialog, title: contextTitle },
  } = useExpandableCardContext();
  const title = titleProp ?? contextTitle;
  const HeadingTag = titleAs;

  if (!title && !subtitle && !description && !children) return null;

  // The brand and the tools share a fixed-height strip above the text. The
  // text keeps the full card width, so tools that mount late (expand) or
  // appear on demand (reset zoom) never change how it wraps.
  return (
    <header className="w-full shrink-0">
      <div className="flex h-9 w-full items-center justify-between pr-2 pl-4 text-xs">
        <div
          aria-hidden="true"
          className="text-primary-700 dark:text-primary-400 flex items-center"
        >
          <PageLogo size={18} className="mr-0.5" />
          donation.watch
        </div>
        <div className="flex items-center">{children}</div>
      </div>
      {title || subtitle || description ? (
        <div className="space-y-2 px-4 pt-3 pb-2">
          {title ? (
            !inDialog && titleId ? (
              <HeadingTag
                id={titleId}
                data-toc-title={tocTitle ?? title}
                className="scroll-mt-4 text-base/5 font-semibold"
              >
                <a href={`#${titleId}`}>{title}</a>
              </HeadingTag>
            ) : (
              <div className="text-base/5 font-semibold">{title}</div>
            )
          ) : null}
          {subtitle ? (
            <div className="text-sm opacity-80">{subtitle}</div>
          ) : null}
          {description ? <p className="text-sm">{description}</p> : null}
        </div>
      ) : null}
    </header>
  );
};

const ExpandableCardToolbar = ({ children }: PropsWithChildren) => {
  return <div className="w-full shrink-0 px-4 pb-3">{children}</div>;
};

const ExpandableCardExpandTool = () => {
  const {
    state: { isExpanded },
    actions: { toggleExpanded },
  } = useExpandableCardContext();
  const tChart = useTranslations("chart");
  const Icon = isExpanded ? X : Expand;

  return (
    <button
      type="button"
      className="hover:text-primary-800 dark:hover:text-primary-400 cursor-pointer p-2"
      onClick={toggleExpanded}
      title={tChart("toggle_fullscreen")}
      aria-label={tChart("toggle_fullscreen")}
    >
      <Icon size={18} />
    </button>
  );
};

const ExpandableCardScrollArea = ({
  collapsedClassName,
  expandedClassName,
  className,
  children,
  ...props
}: ComponentProps<"div"> & {
  collapsedClassName?: string;
  expandedClassName?: string;
}) => {
  const {
    state: { isExpanded },
  } = useExpandableCardContext();

  return (
    <div
      className={cn(
        "w-full",
        isExpanded ? expandedClassName : collapsedClassName,
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
};

const ExpandableCardFooter = ({
  years,
  isFiltered = false,
  extraNote,
}: {
  years?: string[];
  isFiltered?: boolean;
  extraNote?: string;
}) => {
  const country = useRequiredCountryConfig();
  const t = useTranslations();
  const tChart = useTranslations("chart");
  const browserBasedLocale = useBrowserBasedLocale();

  const hasPreliminaryData =
    country.preliminaryDataSince !== undefined &&
    Boolean(years?.some((year) => year >= country.preliminaryDataSince!));

  return (
    <footer className="w-full shrink-0 items-center justify-between space-y-2 px-4 pt-2 pb-4 text-xs">
      <div className="opacity-80">
        {t("footer.build", {
          date: formatTwoDigitDate(
            browserBasedLocale,
            new Date(getBuild(country.id).t),
          ),
        })}
        <br />
        {[
          t("over_min_public_amount", {
            amount: formatCompactCountryCurrency(
              browserBasedLocale,
              country.minPublicDonationAmount,
              country,
            ),
          }),
          country.knownPartyRequirements
            ? t("over_threshold", {
                type:
                  country.knownPartyRequirements.count === -1
                    ? "sum"
                    : country.knownPartyRequirements.sum === -1
                      ? "count"
                      : "both",
                count: country.knownPartyRequirements.count,
                formattedCount: formatNumber(
                  browserBasedLocale,
                  country.knownPartyRequirements.count,
                ),
                sum: formatCompactCountryCurrency(
                  browserBasedLocale,
                  Math.max(0, country.knownPartyRequirements.sum),
                  country,
                ),
              })
            : undefined,
          hasPreliminaryData
            ? t("prelim_data", {
                year: country.preliminaryDataSince!,
              })
            : undefined,
          isFiltered ? tChart("filtered") : undefined,
          extraNote,
        ]
          .filter(isNotNullandNotUndefined)
          .join(", ")}
      </div>
    </footer>
  );
};

export const ExpandableCard = {
  Context: ExpandableCardContext,
  Provider: ExpandableCardProvider,
  Frame: ExpandableCardFrame,
  Header: ExpandableCardHeader,
  Toolbar: ExpandableCardToolbar,
  ExpandTool: ExpandableCardExpandTool,
  ScrollArea: ExpandableCardScrollArea,
  Footer: ExpandableCardFooter,
};
