"use client";
import type { TrackedCountryCode } from "@donationwatch/core/types/country";

import { countryCodesToCountry } from "@donationwatch/core/utils/countries";
import { ArrowUpRight, X } from "lucide-react";
import { useLocale } from "next-intl";
import { useEffect, useId, useRef, useSyncExternalStore } from "react";

import { useDetectedCountry } from "@/hooks/use-api";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";

const DISMISSED_STORAGE_KEY = "dw:detected-country-dismissed";
const dismissedListeners = new Set<() => void>();

const subscribeDismissed = (listener: () => void) => {
  dismissedListeners.add(listener);
  return () => {
    dismissedListeners.delete(listener);
  };
};

const readDismissed = (): boolean => {
  try {
    return window.sessionStorage.getItem(DISMISSED_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
};

const persistDismissed = ({ notify }: { notify: boolean }): void => {
  try {
    window.sessionStorage.setItem(DISMISSED_STORAGE_KEY, "1");
  } catch {
    // Ignore storage errors in restricted browsing modes.
  }

  if (notify) {
    dismissedListeners.forEach((listener) => listener());
  }
};

const supportsNativePopover = (): boolean =>
  typeof HTMLElement !== "undefined" &&
  Object.hasOwn(HTMLElement.prototype, "popover");

const hasAriaNotify = (): boolean =>
  typeof document !== "undefined" &&
  typeof (document as Document & { ariaNotify?: unknown }).ariaNotify ===
    "function";

const notifyScreenReader = (text: string): void => {
  if (!hasAriaNotify()) return;
  (
    document as Document & { ariaNotify: (announcement: string) => void }
  ).ariaNotify(text);
};

type DetectedCountryToastProps = {
  href: string;
  title: string;
  description: string;
  actionLabel: string;
  closeLabel: string;
  onDismiss: (options: { immediate: boolean }) => void;
};

const DetectedCountryToast = ({
  href,
  title,
  description,
  actionLabel,
  closeLabel,
  onDismiss,
}: DetectedCountryToastProps) => {
  const popoverId = useId();
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = popoverRef.current;
    if (!el) return;

    if (supportsNativePopover() && !el.matches(":popover-open")) {
      el.showPopover();
    }
  }, []);

  const handleToggle = (event: React.ToggleEvent<HTMLDivElement>) => {
    if (event.newState === "closed") {
      onDismiss({ immediate: false });
    }
  };

  const handleDismissClick = () => {
    onDismiss({ immediate: !supportsNativePopover() });
  };

  return (
    <div
      ref={popoverRef}
      id={popoverId}
      popover="manual"
      role="region"
      data-nosnippet=""
      aria-label={actionLabel}
      onToggle={handleToggle}
      className="detected-country-popover text-foreground fixed inset-x-4 top-auto bottom-[max(1rem,env(safe-area-inset-bottom))] z-50 m-0 mx-auto max-w-md overflow-visible border-0 bg-transparent p-0 sm:right-6 sm:bottom-6 sm:left-auto sm:mx-0 sm:w-auto"
    >
      <div className="flex items-center gap-1 rounded-md border border-zinc-200/80 bg-white/95 p-1 shadow-lg ring-1 ring-black/5 backdrop-blur-md ring-inset dark:border-black/50 dark:bg-zinc-900/95 dark:ring-white/10">
        <a
          data-testid="detected-country"
          rel="nofollow"
          href={href}
          title={actionLabel}
          className="focus-visible:ring-ring flex min-w-0 flex-1 items-center gap-3 rounded-sm px-3 py-1.5 text-left text-sm transition hover:bg-zinc-50 focus-visible:ring-2 focus-visible:outline-none dark:hover:bg-zinc-800"
        >
          <ArrowUpRight aria-hidden={true} className="size-4.5 shrink-0" />
          <div className="min-w-0">
            <span className="font-medium">{title}</span>
            <br />
            <span className="text-muted-foreground">{description}</span>
          </div>
        </a>
        <button
          type="button"
          popoverTarget={popoverId}
          popoverTargetAction="hide"
          aria-label={closeLabel}
          onClick={handleDismissClick}
          className="text-muted-foreground hover:text-foreground focus-visible:ring-ring hover:text-foreground inline-flex size-8 shrink-0 items-center justify-center self-start rounded-sm transition hover:bg-zinc-100 focus-visible:ring-2 focus-visible:outline-none dark:hover:bg-zinc-800"
        >
          <X aria-hidden={true} className="size-4" />
        </button>
      </div>
    </div>
  );
};

/**
 * Suggests the visitor's own country. Googlebot renders the page from a US
 * address and sees the suggestion too, so both elements carry
 * `data-nosnippet` to keep the text out of search result snippets.
 */
export const DetectedCountry = ({
  countryCode,
}: {
  countryCode?: TrackedCountryCode;
}) => {
  const t = useTranslations();
  const locale = useLocale();
  const { data, isLoading, error } = useDetectedCountry();
  const dismissed = useSyncExternalStore(
    subscribeDismissed,
    readDismissed,
    () => true,
  );

  const detectedCountryCode =
    !dismissed &&
    !isLoading &&
    !error &&
    data?.country &&
    (!countryCode || data.country !== countryCode)
      ? data.country
      : null;

  const detectedCountry = detectedCountryCode
    ? t.raw(`countries.${detectedCountryCode}`)
    : null;
  const titleText = detectedCountry
    ? t("detect_country.title", { country: detectedCountry })
    : "";
  const descriptionText = detectedCountry
    ? t("detect_country.description", { country: detectedCountry })
    : "";
  const announcement = detectedCountryCode
    ? `${titleText} ${descriptionText} Actions available.`
    : "";

  useEffect(() => {
    if (announcement) {
      notifyScreenReader(announcement);
    }
  }, [announcement]);

  const liveRegionText = announcement && !hasAriaNotify() ? announcement : "";

  return (
    <>
      <div
        className="sr-only"
        aria-live="polite"
        aria-atomic="true"
        data-nosnippet=""
      >
        {liveRegionText}
      </div>
      {detectedCountryCode && detectedCountry ? (
        <DetectedCountryToast
          href={`/${locale}/${countryCodesToCountry[detectedCountryCode]}`}
          title={titleText}
          description={descriptionText}
          actionLabel={t("detect_country.action", { country: detectedCountry })}
          closeLabel={t("actions.close")}
          onDismiss={({ immediate }) => persistDismissed({ notify: immediate })}
        />
      ) : null}
    </>
  );
};
