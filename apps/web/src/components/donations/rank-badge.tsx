import {
  RANK_BADGE_COLORS,
  RANK_BADGE_FALLBACK_TAILWIND,
} from "@donationwatch/ui/lib/rank-badge-styles";

export const RankBadge = ({
  rank,
  className,
}: {
  rank: number;
  className?: string;
}) => {
  return (
    <span
      aria-hidden={true}
      className={
        "inline-flex min-w-9 shrink-0 items-center justify-center rounded-md bg-linear-to-r px-1 py-1 text-center leading-none tabular-nums " +
        (RANK_BADGE_COLORS[rank]?.tailwind ?? RANK_BADGE_FALLBACK_TAILWIND) +
        (className !== undefined ? ` ${className}` : " mr-2")
      }
    >
      #{rank}
    </span>
  );
};
