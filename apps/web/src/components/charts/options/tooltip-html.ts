import { escapeHtml } from "@donationwatch/core/utils/string";

export const renderTooltipCard = (
  content: string,
  /** `wide` fits a table with several value columns. */
  width: "default" | "wide" = "default",
): string => {
  const maxWidth =
    width === "wide" ? "max-w-[min(28rem,calc(100vw-2rem))]" : "max-w-60";
  return `<div class="${maxWidth} text-wrap">${content}</div>`;
};

export const renderPartyDotHeader = (
  color: string,
  label: string,
  options?: {
    className?: string;
    withBorder?: boolean;
  },
): string => {
  const rowClass = options?.className
    ? `flex items-center font-semibold ${options.className}`
    : "flex items-center font-semibold";
  const dotClass = options?.withBorder
    ? "mr-2 inline-block h-2 w-2 shrink-0 rounded-full border border-solid border-transparent dark:border-zinc-600"
    : "mr-2 inline-block h-2 w-2 shrink-0 rounded-full";

  return `<div class="${rowClass}"><div class="${dotClass}" style="background-color: ${color}"></div><div>${label}</div></div>`;
};

export const renderLabelValueTooltip = (
  label: string,
  formattedValue: string,
): string => {
  return renderTooltipCard(
    `<div class="font-semibold">${label}</div><div>${formattedValue}</div>`,
  );
};

export const renderPartyValueTooltip = (
  color: string,
  partyLabel: string,
  formattedValue: string,
): string => {
  const header = renderPartyDotHeader(color, partyLabel, { withBorder: true });
  return renderTooltipCard(`${header}<div>${formattedValue}</div>`);
};

export const renderCategoryDonorTooltip = (
  color: string,
  categoryLabel: string,
  donorLabel: string,
  formattedValue: string,
): string => {
  const header = renderPartyDotHeader(color, categoryLabel, {
    className: "mb-1",
  });
  return renderTooltipCard(
    `${header}<div class="font-medium">${donorLabel}</div><div>${formattedValue}</div>`,
  );
};

export const renderTitleLinesTooltip = (
  title: string,
  lines: string[],
): string => {
  const escapedTitle = `<div class="font-semibold">${escapeHtml(title)}</div>`;
  const body = lines.map((line) => `<div>${escapeHtml(line)}</div>`).join("");
  return renderTooltipCard(`${escapedTitle}${body}`);
};

export interface TooltipTableRow {
  color: string;
  label: string;
  /** Optional compact secondary badge next to the label (e.g. vote share). */
  sublabel?: string;
  cells: string[];
}

export const renderSeriesTableTooltip = (
  title: string,
  rows: TooltipTableRow[],
  footer?: string,
  /** Column headers for the value cells, one per cell. */
  columns?: string[],
): string => {
  const header = `<div class="mb-1.5 font-semibold">${escapeHtml(title)}</div>`;
  const columnRow = columns
    ? `<tr><th></th>${columns
        .map(
          (column) =>
            `<th class="pb-1 pl-3 text-right align-bottom text-xs leading-tight font-normal text-wrap opacity-70">${escapeHtml(column)}</th>`,
        )
        .join("")}</tr>`
    : "";
  const bodyRows = rows
    .map((row) => {
      const dot = `<span class="inline-block h-2 w-2 shrink-0 rounded-full" style="background-color:${row.color}"></span>`;
      const sublabel = row.sublabel
        ? `<span class="text-xs tabular-nums opacity-70">${escapeHtml(row.sublabel)}</span>`
        : "";
      const cells = row.cells
        .map(
          (cell) =>
            `<td class="py-0.5 pl-3 text-right whitespace-nowrap tabular-nums">${escapeHtml(cell)}</td>`,
        )
        .join("");
      return `<tr><td class="py-0.5 pr-1 align-middle"><div class="flex items-center gap-1.5 whitespace-nowrap">${dot}<span>${escapeHtml(row.label)}</span>${sublabel}</div></td>${cells}</tr>`;
    })
    .join("");
  const footerHtml = footer
    ? `<div class="mt-1 border-t border-zinc-200 pt-1 dark:border-zinc-700">${escapeHtml(footer)}</div>`
    : "";
  return renderTooltipCard(
    `${header}<table class="w-full">${columnRow}${bodyRows}</table>${footerHtml}`,
    columns ? "wide" : "default",
  );
};
