import { sumBy } from "@donationwatch/core/utils/math";
import { cn } from "@donationwatch/ui/lib/utils";

export interface ColorSegment {
  id: string;
  color: string;
  value: number;
}

/**
 * The stacked party line without any data lookup: one segment per entry,
 * sized by its share of the total. Server Components outside a
 * `CountryProvider` (e.g. the cross-country root page) can render it too.
 */
export const StackedColorSegments = ({
  segments,
  direction = "horizontal",
  title,
}: {
  segments: ColorSegment[];
  direction?: "horizontal" | "vertical";
  title?: string;
}) => {
  const total = sumBy(segments, ({ value }) => value);
  if (!total) return null;

  return (
    <div
      aria-hidden="true"
      title={title}
      className={cn(
        "flex h-full w-full gap-0.5 *:h-full *:rounded-xs",
        direction === "horizontal" ? "" : "flex-col",
      )}
    >
      {segments.map(({ id, color, value }) => (
        <div
          key={id}
          style={{
            backgroundColor: color,
            [direction === "horizontal" ? "width" : "height"]:
              `${((value / total) * 100).toFixed(2)}%`,
          }}
        />
      ))}
    </div>
  );
};
