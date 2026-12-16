import type { PropsWithChildren, ReactNode } from "react";

import { Card } from "@donationwatch/ui/components/card";
import { cn } from "@donationwatch/ui/lib/utils";

import type { ColorSegment } from "@/components/charts/stacked-color-segments";

import { AppLink } from "@/components/app-link";
import { StackedColorSegments } from "@/components/charts/stacked-color-segments";
import { RankBadge } from "@/components/donations/rank-badge";
import { PartyColorDot } from "@/components/parties/party-color-dot";

/** Ranks up to this one render as tiles, later ranks as compact rows. */
const TILE_RANKS = 3;

const LINK_HOVER = "hover:text-primary-700 dark:hover:text-primary-400";

interface EntryProps {
  amount: ReactNode;
  /** The donor's name, usually a `Podium.DonorLink`. */
  donor: ReactNode;
  /** An optional control next to the donor, e.g. a link to the donation page. */
  action?: ReactNode;
}

interface TileProps extends EntryProps {
  /** The vertical bar on the left, e.g. a `Podium.PartySharesBar`. */
  accent: ReactNode;
}

const Root = ({
  id,
  title,
  children,
}: PropsWithChildren<{ id?: string; title: string }>) => (
  <div id={id} className="min-w-0">
    <h3 className="mb-3 text-sm font-semibold">{title}</h3>
    <ol className="xs:grid-cols-2 grid list-none grid-cols-1 gap-x-2 p-0">
      {children}
    </ol>
  </div>
);

const TileRank = ({ rank, className }: { rank: number; className: string }) => (
  <span
    aria-hidden="true"
    className={cn(
      "text-muted-foreground absolute text-xs font-semibold tabular-nums",
      className,
    )}
  >
    #{rank}
  </span>
);

const Leader = ({
  accent,
  amount,
  donor,
  action,
  children,
}: PropsWithChildren<TileProps>) => (
  <Card
    render={<li />}
    padding="none"
    className="xs:col-span-2 relative mb-2 flex gap-3 rounded-md p-2"
  >
    {accent}
    <TileRank rank={1} className="top-2 right-2" />
    <div className="min-w-0 flex-1">
      <div className="xs:text-5xl pt-2 pr-8 text-4xl font-medium tabular-nums">
        {amount}
      </div>
      <div className="mt-1 flex min-w-0 items-center gap-2 text-lg">
        {donor}
        {action}
      </div>
      <div className="mt-1 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        {children}
      </div>
    </div>
  </Card>
);

const RunnerUp = ({
  rank,
  accent,
  amount,
  donor,
  action,
  children,
}: PropsWithChildren<TileProps & { rank: number }>) => (
  <Card
    render={<li />}
    padding="none"
    className="relative mb-2 flex min-w-0 gap-3 rounded-md p-2"
  >
    {accent}
    <TileRank rank={rank} className="top-2 right-2" />
    <div className="min-w-0 flex-1">
      <div className="pt-1 pr-7 text-lg leading-none font-medium tabular-nums">
        {amount}
      </div>
      <div className="mt-1 flex min-w-0 items-center gap-1.5 text-sm">
        {donor}
        {action}
      </div>
      {/* one line, so all runner-up tiles keep the same height; the party name truncates first */}
      <div className="mt-1 flex min-w-0 items-center gap-x-2 overflow-hidden text-xs whitespace-nowrap">
        {children}
      </div>
    </div>
  </Card>
);

const Row = ({
  rank,
  amount,
  donor,
  action,
  children,
}: PropsWithChildren<EntryProps & { rank: number }>) => (
  <li
    data-rank-row=""
    className="xs:col-span-2 flex min-w-0 items-center gap-2 py-2.5 text-sm [[data-rank-row]+&]:border-t [[data-rank-row]+&]:border-zinc-200 dark:[[data-rank-row]+&]:border-zinc-800"
  >
    <RankBadge rank={rank} className="mr-0" />
    {action}
    {donor}
    <span className="flex shrink-0 items-center gap-2 text-xs">{children}</span>
    <span className="ml-auto shrink-0 pl-2 font-medium tabular-nums">
      {amount}
    </span>
  </li>
);

/**
 * Picks the variant for a rank: the leader tile, a runner-up tile, or a row.
 * Tiles show `meta`, rows the shorter `rowMeta`.
 */
const Entry = ({
  rank,
  meta,
  rowMeta,
  accent,
  ...entry
}: TileProps & { rank: number; meta: ReactNode; rowMeta: ReactNode }) => {
  if (rank === 1)
    return (
      <Leader accent={accent} {...entry}>
        {meta}
      </Leader>
    );
  if (rank <= TILE_RANKS)
    return (
      <RunnerUp rank={rank} accent={accent} {...entry}>
        {meta}
      </RunnerUp>
    );
  return (
    <Row rank={rank} {...entry}>
      {rowMeta}
    </Row>
  );
};

/**
 * A server-safe donor link. The shared `DonorLink` needs a `CountryProvider`,
 * which the cross-country root page does not have.
 */
const DonorLink = ({ name, href }: { name: string; href: string }) => (
  <AppLink
    href={href}
    title={name}
    className={`min-w-0 truncate font-medium ${LINK_HOVER}`}
  >
    {name}
  </AppLink>
);

const PartyLink = ({
  href,
  color,
  name,
  nameClassName = "truncate",
}: {
  href: string;
  color: string;
  name: string;
  nameClassName?: string;
}) => (
  <AppLink
    href={href}
    title={name}
    className={`inline-flex min-w-0 items-center gap-1.5 ${LINK_HOVER}`}
  >
    <PartyColorDot color={color} />
    <span className={nameClassName}>{name}</span>
  </AppLink>
);

/**
 * The tile's left bar: the vertical stacked party line, so a donor who gave to
 * several parties shows each party's share in its color.
 */
const PartySharesBar = ({ shares }: { shares: ColorSegment[] }) => (
  <div className="w-2 shrink-0 overflow-hidden rounded-full">
    <StackedColorSegments segments={shares} direction="vertical" />
  </div>
);

export const Podium = {
  Root,
  Entry,
  DonorLink,
  PartyLink,
  PartySharesBar,
};
