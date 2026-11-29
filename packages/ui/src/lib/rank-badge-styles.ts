export interface RankBadgeColorSpec {
  from: string;
  to: string;
  text: string;
  tailwind: string;
}

export const RANK_BADGE_COLORS: Record<number, RankBadgeColorSpec> = {
  1: {
    from: "#fef9c3",
    to: "#fef08a",
    text: "#422006",
    tailwind:
      "from-yellow-100 to-yellow-200 text-yellow-950 dark:from-yellow-950/80 dark:to-yellow-900/70 dark:text-yellow-300 dark:ring-1 dark:ring-yellow-500/30",
  },
  2: {
    from: "#f3f4f6",
    to: "#e5e7eb",
    text: "#030712",
    tailwind:
      "from-gray-100 to-gray-200 text-gray-950 dark:from-zinc-800 dark:to-zinc-700/70 dark:text-zinc-200 dark:ring-1 dark:ring-zinc-600/40",
  },
  3: {
    from: "#fef3c7",
    to: "#fde68a",
    text: "#451a03",
    tailwind:
      "from-amber-100 to-amber-200 text-amber-950 dark:from-amber-950/80 dark:to-amber-900/60 dark:text-amber-300 dark:ring-1 dark:ring-amber-600/30",
  },
};

export const RANK_BADGE_FALLBACK_TEXT = "#52525b";
export const RANK_BADGE_FALLBACK_TAILWIND = "text-zinc-600 dark:text-zinc-400";
