export const renderTooltipCard = (content: string): string => {
  return `<div class="max-w-60 text-wrap">${content}</div>`;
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
