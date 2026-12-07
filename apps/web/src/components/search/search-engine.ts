import type { ReceiverId } from "@donationwatch/core/types/donation";
import type { Party } from "@donationwatch/core/types/party";

import { PartyField } from "@donationwatch/core/types/party";
import { getLongName } from "@donationwatch/core/utils/party";
import { serializeYears } from "@donationwatch/core/utils/serializers";
import {
  matchesSearch,
  normalizeSearch,
} from "@donationwatch/core/utils/string";

export const MAX_DONOR_RESULTS = 15;

export interface PartySearchItem {
  type: "party";
  id: ReceiverId;
}

export interface YearSearchItem {
  type: "year";
  id: string;
}

export interface LegislativeYearsSearchItem {
  type: "legislative-years";
  id: string;
}

export interface DonorSearchItem {
  type: "donor";
  id: string;
  name: string;
}

export type SearchItem =
  | PartySearchItem
  | YearSearchItem
  | LegislativeYearsSearchItem
  | DonorSearchItem;

export interface SearchGroup<T = SearchItem> {
  id: string;
  title: string;
  items: T[];
}

export interface SearchCursor {
  groupIdx: number;
  itemIdx: number;
}

export const INITIAL_SEARCH_CURSOR: SearchCursor = {
  groupIdx: 0,
  itemIdx: -1,
};

export interface BuildSearchGroupsInput {
  query: string;
  parties: readonly Party[];
  years: readonly string[];
  legislativeYears: readonly string[][];
  donors: readonly [name: string, normalizedSearch: string][];
  includeDonors: boolean;
  labels: {
    parties: string;
    years: string;
    legislativeYears: string;
    donors: string;
  };
}

export function buildSearchGroups({
  query,
  parties,
  years,
  legislativeYears,
  donors,
  includeDonors,
  labels,
}: BuildSearchGroupsInput): SearchGroup[] {
  const searchNorm = normalizeSearch(query);

  const filteredParties = parties.filter(
    (party) =>
      matchesSearch(party[PartyField.Id], searchNorm) ||
      matchesSearch(getLongName(party), searchNorm) ||
      matchesSearch(party[PartyField.Short], searchNorm),
  );
  const filteredYears = years
    .toReversed()
    .filter((year) => matchesSearch(year, searchNorm));
  const filteredLegislativeYears = legislativeYears.filter((group) =>
    group.some((year) => matchesSearch(year, searchNorm)),
  );

  const groups: SearchGroup[] = [
    {
      id: "parties",
      title: labels.parties,
      items: filteredParties.map((party): PartySearchItem => ({
        type: "party",
        id: party[PartyField.Id],
      })),
    },
    {
      id: "year",
      title: labels.years,
      items: filteredYears.map((year): YearSearchItem => ({
        type: "year",
        id: year,
      })),
    },
    {
      id: "legislative-years",
      title: labels.legislativeYears,
      items: filteredLegislativeYears.map(
        (group): LegislativeYearsSearchItem => ({
          type: "legislative-years",
          id: serializeYears(group),
        }),
      ),
    },
  ];

  if (includeDonors) {
    const filteredDonors = donors
      .filter(
        ([, normalized]) => !searchNorm || normalized.includes(searchNorm),
      )
      .slice(0, MAX_DONOR_RESULTS);

    groups.push({
      id: "donors",
      title: labels.donors,
      items: filteredDonors.map(([name]): DonorSearchItem => ({
        type: "donor",
        id: name,
        name,
      })),
    });
  }

  return groups;
}

export function moveCursorNext<T>(
  groups: readonly SearchGroup<T>[],
  cursor: SearchCursor,
): SearchCursor {
  if (groups.length === 0) return cursor;

  let nextGroupIdx = cursor.groupIdx;
  let nextItemIdx = cursor.itemIdx;

  if (nextGroupIdx < 0 || nextGroupIdx >= groups.length) {
    nextGroupIdx = 0;
    nextItemIdx = -1;
  }

  do {
    const group = groups[nextGroupIdx];
    if (group && nextItemIdx < group.items.length - 1) {
      nextItemIdx++;
    } else {
      nextGroupIdx++;
      nextItemIdx = 0;
    }
  } while (
    nextGroupIdx < groups.length &&
    groups[nextGroupIdx].items.length === 0
  );

  if (nextGroupIdx < groups.length) {
    return { groupIdx: nextGroupIdx, itemIdx: nextItemIdx };
  }

  return cursor;
}

export function moveCursorPrevious<T>(
  groups: readonly SearchGroup<T>[],
  cursor: SearchCursor,
): SearchCursor {
  if (groups.length === 0) return cursor;

  let prevGroupIdx = cursor.groupIdx;
  let prevItemIdx = cursor.itemIdx;

  if (prevGroupIdx < 0) return cursor;
  if (prevGroupIdx >= groups.length) {
    prevGroupIdx = groups.length - 1;
    prevItemIdx = groups[prevGroupIdx].items.length;
  }

  do {
    if (prevItemIdx > 0) {
      prevItemIdx--;
    } else {
      prevGroupIdx--;
      if (prevGroupIdx >= 0) {
        prevItemIdx = groups[prevGroupIdx].items.length - 1;
      }
    }
  } while (prevGroupIdx >= 0 && groups[prevGroupIdx].items.length === 0);

  if (prevGroupIdx >= 0) {
    return { groupIdx: prevGroupIdx, itemIdx: prevItemIdx };
  }

  return cursor;
}

export function getSelectedItem<T>(
  groups: readonly SearchGroup<T>[],
  cursor: SearchCursor,
): T | undefined {
  if (cursor.groupIdx < 0 || cursor.groupIdx >= groups.length) {
    return undefined;
  }
  const items = groups[cursor.groupIdx].items;
  if (cursor.itemIdx < 0 || cursor.itemIdx >= items.length) {
    return undefined;
  }
  return items[cursor.itemIdx];
}
