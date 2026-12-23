"use client";

import {
  formatCountryCurrency,
  formatNumber,
  formatYearsRange,
} from "@donationwatch/core/utils/formatter";
import { Button } from "@donationwatch/ui/components/button";
import { cn } from "@donationwatch/ui/lib/utils";
import { ArrowRight, X } from "lucide-react";

import { DonorLink } from "@/components/donors/donor-link";
import { PartyColorDot } from "@/components/parties/party-color-dot";
import { useRequiredCountryConfig } from "@/components/providers/country-provider";
import { textLinkClassName } from "@/components/text-link";
import { useBrowserBasedLocale } from "@/hooks/use-browser-based-locale";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";

import { useField, useReceivers } from "./field-context";
import { useFieldParams } from "./field-params";

/** On a phone, the card lies below the field and may be out of sight. */
const showOnPhone = (element: HTMLElement | null) => {
  if (window.matchMedia("(min-width: 640px)").matches) return;
  element?.scrollIntoView({ block: "nearest" });
};

/** Who gave the selected balls, and what else this donor gave. */
export const DonationCard = () => {
  const {
    set,
    parties,
    state: { selected, isOnLeft },
    actions: { select },
  } = useField();
  const {
    state: { years },
  } = useFieldParams();
  const t = useTranslations("soccer_fields");
  const tActions = useTranslations("actions");
  const country = useRequiredCountryConfig();
  const locale = useBrowserBasedLocale();
  const receiverOf = useReceivers();
  const patch = selected === null ? undefined : set?.patches[selected];
  const party = patch && parties[patch.party];
  if (!set || !patch || !party) return null;
  const receiver = receiverOf(patch.receiver) ?? party;

  const format = (amount: number) =>
    formatCountryCurrency(locale, amount, country);
  const { donor, bundle } = patch;
  const title = bundle
    ? t("card.bundle", { party: party.name })
    : (donor ?? t("card.unnamed"));
  const amount = bundle?.sum ?? patch.amount;
  const balls = Math.max(1, Math.round(amount / set.ballValue));
  const sums = donor ? set.donorSums(donor) : [];
  const hasMore = sums.length > 1 || (sums[0]?.sum ?? 0) > amount + 0.5;

  return (
    <section
      aria-label={title}
      data-testid="soccer-fields-donation"
      ref={showOnPhone}
      className={cn(
        "space-y-2 border-zinc-200 bg-white p-4 text-sm max-sm:border-b sm:absolute sm:z-20 sm:w-80 sm:rounded-md sm:border sm:p-3 sm:shadow-sm dark:border-zinc-700 dark:bg-zinc-900",
        // not on the selected balls, and not on what one ball stands for
        isOnLeft ? "sm:right-3 sm:bottom-3" : "sm:bottom-14 sm:left-3",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="font-semibold break-words">{title}</div>
          <div className="flex items-center gap-1.5 tabular-nums">
            {format(amount)}
            <PartyColorDot color={receiver.color} />
            {receiver.name}
          </div>
          <div className="tabular-nums">
            {t("balls", {
              count: balls,
              formattedCount: formatNumber(locale, balls),
            })}
          </div>
        </div>
        <Button
          variant="ghost"
          size="icon"
          aria-label={tActions("close")}
          onClick={() => select(null)}
        >
          <X />
        </Button>
      </div>
      {bundle ? (
        <p>
          {t("card.bundle_text", {
            count: bundle.count,
            formattedCount: formatNumber(locale, bundle.count),
          })}
        </p>
      ) : null}
      {hasMore ? (
        <div className="space-y-1">
          <p>{t("card.all", { years: formatYearsRange(years) })}</p>
          <ul className="max-h-28 space-y-1 overflow-y-auto">
            {sums.map((entry) => {
              const { name, color } =
                receiverOf(entry.receiver) ?? parties[entry.party];
              return (
                <li key={entry.receiver} className="flex items-center gap-2">
                  <PartyColorDot color={color} />
                  <span className="min-w-0 flex-1 truncate">{name}</span>
                  <span className="tabular-nums">{format(entry.sum)}</span>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
      {donor ? (
        <DonorLink donor={donor} className={textLinkClassName}>
          <span className="inline-flex items-center gap-1">
            {t("card.open")}
            <ArrowRight className="size-4" aria-hidden="true" />
          </span>
        </DonorLink>
      ) : null}
    </section>
  );
};
