"use client";

import type { EntityId } from "@donationwatch/core/utils/entity-id";

import { parseId } from "@donationwatch/core/utils/entity-id";
import { Button } from "@donationwatch/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@donationwatch/ui/components/dropdown-menu";
import {
  BookOpen,
  Check,
  CircleAlert,
  EllipsisVertical,
  Fingerprint,
  Link2,
} from "lucide-react";
import { useLocale } from "next-intl";
import { useState } from "react";

import { AppLink } from "@/components/app-link";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";
import { useCopyToClipboard } from "@/hooks/use-copy-to-clipboard";
import { methodologyIdentifiersPath } from "@/utils/entity-routes";

type CopyTarget = "link" | "id";

/**
 * The "⋮" menu next to the title of a party, donor or donation page: copy
 * the page link, copy the stable id, learn how ids work. The id stays out of
 * sight until the menu is open. The kind (`pty_`, `dnr_`, `txn_`) and the
 * country come from the id itself.
 */
export const EntityActionsMenu = ({
  id,
  href,
}: {
  id: EntityId;
  /** The page's canonical path, e.g. a party's path without its tab. */
  href: string;
}) => {
  const t = useTranslations("common.entity_actions");
  const locale = useLocale();
  const linkClipboard = useCopyToClipboard();
  const idClipboard = useCopyToClipboard();
  const [failed, setFailed] = useState<CopyTarget | null>(null);

  const parsed = parseId(id);
  if (!parsed) throw new Error(`EntityActionsMenu: invalid entity id ${id}`);
  const { kind, country } = parsed;

  const copy = async (target: CopyTarget) => {
    const ok =
      target === "link"
        ? await linkClipboard.copy(`${window.location.origin}${href}`)
        : await idClipboard.copy(id);
    setFailed(ok ? null : target);
  };

  const copyLabel = (
    target: CopyTarget,
    copied: boolean,
    idle: string,
    done: string,
  ) => (failed === target ? t("copy_failed") : copied ? done : idle);

  const linkLabel = copyLabel(
    "link",
    linkClipboard.copied,
    t("copy_link"),
    t("link_copied"),
  );
  const idLabel = copyLabel(
    "id",
    idClipboard.copied,
    t("copy_id", { kind }),
    t("id_copied", { kind }),
  );
  // read out by screen readers: a menu item's changed text is not announced
  const announcement =
    failed !== null
      ? t("copy_failed")
      : linkClipboard.copied
        ? t("link_copied")
        : idClipboard.copied
          ? t("id_copied", { kind })
          : "";

  const icon = (target: CopyTarget, copied: boolean, Idle: typeof Link2) =>
    failed === target ? <CircleAlert /> : copied ? <Check /> : <Idle />;

  return (
    <>
      <span role="status" className="sr-only">
        {announcement}
      </span>
      <DropdownMenu
        modal={false}
        onOpenChange={(open) => {
          if (!open) setFailed(null);
        }}
      >
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="icon-lg"
              aria-label={t("actions")}
              title={t("actions")}
            />
          }
        >
          <EllipsisVertical />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64">
          <DropdownMenuGroup>
            {/* stays open on click, so the "copied" feedback is visible */}
            <DropdownMenuItem closeOnClick={false} onClick={() => copy("link")}>
              {icon("link", linkClipboard.copied, Link2)}
              {linkLabel}
            </DropdownMenuItem>
            <DropdownMenuItem
              closeOnClick={false}
              onClick={() => copy("id")}
              aria-label={idLabel}
            >
              {icon("id", idClipboard.copied, Fingerprint)}
              <span className="flex min-w-0 flex-col">
                <span>{idLabel}</span>
                <code className="text-muted-foreground truncate font-mono text-sm">
                  {id}
                </code>
              </span>
            </DropdownMenuItem>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            render={
              <AppLink href={methodologyIdentifiersPath(locale, country)} />
            }
          >
            <BookOpen />
            {t("how_it_works")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
};
