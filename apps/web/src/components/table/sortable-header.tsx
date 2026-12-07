"use client";

import type { SortDirection } from "@tanstack/react-table";
import type { PropsWithChildren } from "react";

import { cn } from "@donationwatch/ui/lib/utils";
import { ArrowDownNarrowWide, ArrowUpNarrowWide } from "lucide-react";

import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";

/** The sorting API of a TanStack Table column, which every table's columns satisfy. */
export interface SortableColumn {
  getCanSort: () => boolean;
  getIsSorted: () => false | SortDirection;
  getNextSortingOrder: () => false | SortDirection;
  getToggleSortingHandler: () => undefined | ((event: unknown) => void);
}

const ARIA_SORT = {
  asc: "ascending",
  desc: "descending",
} as const satisfies Record<SortDirection, string>;

const SORT_ICON = {
  asc: ArrowDownNarrowWide,
  desc: ArrowUpNarrowWide,
} satisfies Record<SortDirection, unknown>;

/** Value for `aria-sort` on the `<th>`; only the sorted column carries it. */
export const toAriaSort = (column: SortableColumn) => {
  const sorted = column.getIsSorted();
  return sorted ? ARIA_SORT[sorted] : undefined;
};

/**
 * Content of a table header cell: a native sort `<button>` when the column can
 * sort, plain text otherwise. Put `aria-sort={toAriaSort(column)}` on the
 * surrounding `<th>` so assistive technology announces the sort state.
 */
export const SortableHeader = ({
  column,
  className,
  children,
}: PropsWithChildren<{ column: SortableColumn; className?: string }>) => {
  const tSort = useTranslations("sort");
  const sorted = column.getIsSorted();
  const Icon = sorted ? SORT_ICON[sorted] : null;

  const content = (
    <>
      <span>{children}</span>
      {Icon ? <Icon size={16} className="shrink-0" /> : null}
    </>
  );

  if (!column.getCanSort()) {
    return (
      <div className={cn("flex items-center gap-1", className)}>{content}</div>
    );
  }

  return (
    <button
      type="button"
      className={cn(
        "hover:text-primary flex w-full cursor-pointer items-center gap-1 text-left transition-colors select-none",
        className,
      )}
      onClick={column.getToggleSortingHandler()}
      title={tSort(column.getNextSortingOrder() || "clear")}
    >
      {content}
    </button>
  );
};
