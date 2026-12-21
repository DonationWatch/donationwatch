"use client";

import type { Donation, ReceiverId } from "@donationwatch/core/types/donation";
import type { Party } from "@donationwatch/core/types/party";
import type { PropsWithChildren, Ref } from "react";

import {
  DonationField,
  DonationType,
} from "@donationwatch/core/types/donation";
import { DonorType } from "@donationwatch/core/types/donor";
import { PartyField } from "@donationwatch/core/types/party";
import { BRAND_COLOR } from "@donationwatch/core/utils/config";
import { donationYear } from "@donationwatch/core/utils/date";
import { Features, hasFeature } from "@donationwatch/core/utils/features";
import { createParser, useQueryStates, parseAsInteger, throttle } from "nuqs";
import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useState,
  useImperativeHandle,
  Suspense,
  useRef,
  memo,
} from "react";
import * as v from "valibot";

import {
  useParties,
  useRequiredCountryConfig,
} from "@/components/providers/country-provider";

const yearParser = parseAsInteger;

const partiesParser = createParser({
  parse: (query) => {
    if (!query || query === "__ALL__") return null;
    if (query === "__NONE__") return [];
    const items = query.split(",");
    const result = v.safeParse(v.array(v.string()), items);
    return result.success ? result.output : null;
  },
  serialize: (value) => {
    if (!value) return "__ALL__";
    if (value.length === 0) return "__NONE__";
    return value.join(",");
  },
});

const typesParser = createParser({
  parse: (query) => {
    if (!query || query === "__ALL__") return null;
    if (query === "__NONE__") return [];
    const items = query
      .split(",")
      .map(Number)
      .filter((n) => !Number.isNaN(n));
    const result = v.safeParse(v.array(v.pipe(v.number(), v.integer())), items);
    return result.success ? (result.output as DonationType[]) : null;
  },
  serialize: (value) => {
    if (!value) return "__ALL__";
    if (value.length === 0) return "__NONE__";
    return value.join(",");
  },
});

const donorTypesParser = createParser({
  parse: (query) => {
    if (!query || query === "__ALL__") return null;
    if (query === "__NONE__") return [];
    const items = query
      .split(",")
      .map(Number)
      .filter((n) => !Number.isNaN(n));
    const result = v.safeParse(v.array(v.pipe(v.number(), v.integer())), items);
    return result.success ? (result.output as DonorType[]) : null;
  },
  serialize: (value) => {
    if (!value) return "__ALL__";
    if (value.length === 0) return "__NONE__";
    return value.join(",");
  },
});

export interface FilterState {
  fromYear: number;
  toYear: number;
  activePartyIds: ReadonlySet<ReceiverId>;
  activeDonationTypes: ReadonlySet<DonationType>;
  activeDonorTypes: ReadonlySet<DonorType>;
}

export interface FilterBounds {
  minYear: number;
  maxYear: number;
  availableParties: Party[];
  availableDonationTypes: DonationType[];
  availableDonorTypes: DonorType[];
}

export interface FilteredStats {
  totalAmount: number;
  donationCount: number;
  amountPerYear: Record<number, number>;
  amountPerParty: Record<ReceiverId, number>;
}

export interface FilterControls {
  setYearRange: (from: number, to: number) => void;
  toggleParty: (partyId: ReceiverId) => void;
  setSelectedParties: (partyIds: ReceiverId[] | null) => void;
  toggleDonationType: (type: DonationType) => void;
  setSelectedDonationTypes: (types: DonationType[] | null) => void;
  toggleDonorType: (type: DonorType) => void;
  setSelectedDonorTypes: (types: DonorType[] | null) => void;
  resetFilters: () => void;
}

export interface FilterEngineState {
  filteredDonations: Donation[];
  filteredYears: string[];
  filteredParties: string[];
  activeFilters: FilterState;
  bounds: FilterBounds;
  stats: FilteredStats;
  isFiltered: boolean;
  isOpen: boolean;
  yearStats: Record<number, number> | null;
}

export interface FilterEngineActions extends FilterControls {
  setIsOpen: (open: boolean) => void;
  setYearStats: (stats: Record<number, number> | null) => void;
  setAvailableRange: (range: [number, number] | null) => void;
  setDonations: (donations: Donation[]) => void;
}

export interface FilterEngineMeta {
  accentColor: string;
  hasFilterSections: boolean;
}

export interface FilterContextValue {
  state: FilterEngineState;
  actions: FilterEngineActions;
  meta: FilterEngineMeta;
}

export const FilterContext = createContext<FilterContextValue | null>(null);

export interface NuqsSyncHandle {
  setParams: (
    params: Partial<{
      from: number | null;
      to: number | null;
      parties: string[] | null;
      types: DonationType[] | null;
      donorTypes: DonorType[] | null;
    }>,
  ) => Promise<URLSearchParams>;
}

export interface NuqsParams {
  from: number | null;
  to: number | null;
  parties: string[] | null;
  types: DonationType[] | null;
  donorTypes: DonorType[] | null;
}

const FilterNuqsSync = memo(function FilterNuqsSync({
  onParamsChange,
  ref,
}: {
  onParamsChange: (params: NuqsParams) => void;
  ref?: Ref<NuqsSyncHandle>;
}) {
  const [params, setParams] = useQueryStates(
    {
      from: yearParser,
      to: yearParser,
      parties: partiesParser,
      types: typesParser,
      donorTypes: donorTypesParser,
    },
    {
      shallow: true,
      limitUrlUpdates: throttle(100),
    },
  );

  useImperativeHandle(
    ref,
    () => ({
      setParams,
    }),
    [setParams],
  );

  const lastParamsRef = useRef<NuqsParams | null>(null);

  useEffect(() => {
    if (!areNuqsParamsEqual(lastParamsRef.current, params)) {
      lastParamsRef.current = params;
      onParamsChange(params);
    }
  }, [params, onParamsChange]);

  return null;
});

const areNuqsParamsEqual = (a: NuqsParams | null, b: NuqsParams): boolean => {
  return (
    !!a &&
    a.from === b.from &&
    a.to === b.to &&
    areArraysEqual(a.parties, b.parties) &&
    areArraysEqual(a.types, b.types) &&
    areArraysEqual(a.donorTypes, b.donorTypes)
  );
};

const areArraysEqual = <T,>(a: T[] | null, b: T[] | null): boolean => {
  if (a === null && b === null) return true;
  if (a === null || b === null) return false;
  if (a.length !== b.length) return false;
  const setA = new Set(a);
  return b.every((x) => setA.has(x));
};

const BASE_DONATION_TYPES: DonationType[] = [
  DonationType.Money,
  DonationType.MembershipFee,
  DonationType.JoiningFee,
  DonationType.PropertyOrService,
  DonationType.PublicFunds,
  DonationType.DonationsAndFees,
];

const BASE_DONOR_TYPES: DonorType[] = [
  DonorType.Other,
  DonorType.Individual,
  DonorType.Company,
  DonorType.TradeUnion,
  DonorType.PublicFund,
  DonorType.UnincorporatedAssociation,
  DonorType.RegisteredPoliticalParty,
  DonorType.Trust,
  DonorType.FriendlySociety,
  DonorType.LimitedLiabilityPartnership,
  DonorType.BuildingSociety,
  DonorType.NonProfitLegalEntity,
  DonorType.AnonymizedDonor,
];

export const computeFilterBounds = (
  donations: readonly Donation[],
  countryParties: Party[],
  minYear: number,
  maxYear: number,
): FilterBounds => {
  const presentPartyIds = new Set<ReceiverId>();
  const presentDonationTypes = new Set<DonationType>();
  const presentDonorTypes = new Set<DonorType>();

  for (let i = 0; i < donations.length; i++) {
    const d = donations[i];
    presentPartyIds.add(d[DonationField.Receiver]);
    // The type filter below reads a missing type as money, so count it as money here too
    presentDonationTypes.add(
      d[DonationField.DonationType] ?? DonationType.Money,
    );
    if (d[DonationField.DonorType] !== undefined) {
      presentDonorTypes.add(d[DonationField.DonorType]!);
    }
  }

  return {
    minYear,
    maxYear,
    availableParties:
      donations.length > 0
        ? countryParties.filter((p) => presentPartyIds.has(p[PartyField.Id]))
        : countryParties,
    availableDonationTypes:
      donations.length > 0
        ? BASE_DONATION_TYPES.filter((t) => presentDonationTypes.has(t))
        : BASE_DONATION_TYPES,
    availableDonorTypes:
      donations.length > 0
        ? BASE_DONOR_TYPES.filter((t) => presentDonorTypes.has(t))
        : BASE_DONOR_TYPES,
  };
};

export const FilterProvider = ({
  donations: initialDonations = [],
  accentColor = BRAND_COLOR,
  children,
}: PropsWithChildren<{
  donations?: Donation[];
  accentColor?: string;
}>) => {
  const countryConfig = useRequiredCountryConfig();
  const countryParties = useParties();

  const sortedYears = useMemo(
    () =>
      countryConfig.years
        .map((y) => parseInt(y, 10))
        .filter((y) => !Number.isNaN(y))
        .toSorted((a, b) => a - b),
    [countryConfig.years],
  );

  const [donations, setDonationsState] = useState<Donation[]>(initialDonations);
  const [availableRange, setAvailableRangeState] = useState<
    [number, number] | null
  >(null);
  const [isOpen, setIsOpen] = useState(false);
  const [yearStats, setYearStatsState] = useState<Record<
    number,
    number
  > | null>(null);

  const setAvailableRange = useCallback((range: [number, number] | null) => {
    setAvailableRangeState((prev) => {
      if (prev === range) return prev;
      if (!prev || !range) return range;
      if (prev[0] === range[0] && prev[1] === range[1]) return prev;
      return range;
    });
  }, []);

  const setYearStats = useCallback((stats: Record<number, number> | null) => {
    setYearStatsState((prev) => {
      if (prev === stats) return prev;
      if (!prev || !stats) return stats;
      const prevKeys = Object.keys(prev);
      const keys = Object.keys(stats);
      if (prevKeys.length !== keys.length) return stats;
      for (const k of keys) {
        if (prev[parseInt(k, 10)] !== stats[parseInt(k, 10)]) return stats;
      }
      return prev;
    });
  }, []);

  const setDonations = useCallback((newDonations: Donation[]) => {
    setDonationsState((prev) => {
      if (prev === newDonations) return prev;
      if (prev.length !== newDonations.length) return newDonations;
      for (let i = 0; i < prev.length; i++) {
        if (prev[i] !== newDonations[i]) return newDonations;
      }
      return prev;
    });
  }, []);

  // Sync initialDonations if they change from props
  useEffect(() => {
    if (initialDonations && initialDonations.length > 0) {
      setDonations(initialDonations);
    }
  }, [initialDonations, setDonations]);

  const minYear = availableRange
    ? availableRange[0]
    : (sortedYears.at(0) ?? 2000);
  const maxYear = availableRange
    ? availableRange[1]
    : (sortedYears.at(-1) ?? 2026);

  // URL parameters sync state
  const nuqsRef = useRef<NuqsSyncHandle>(null);
  const [urlParams, setUrlParams] = useState<NuqsParams>({
    from: null,
    to: null,
    parties: null,
    types: null,
    donorTypes: null,
  });

  const onParamsChange = useCallback((params: NuqsParams) => {
    setUrlParams(params);
  }, []);

  const [localFilters, setLocalFilters] = useState<NuqsParams>({
    from: null,
    to: null,
    parties: null,
    types: null,
    donorTypes: null,
  });

  useEffect(() => {
    setLocalFilters((prev) => {
      if (areNuqsParamsEqual(prev, urlParams)) return prev;
      return urlParams;
    });
  }, [urlParams]);

  const updateFilter = useCallback((updates: Partial<NuqsParams>) => {
    setLocalFilters((prev) => ({ ...prev, ...updates }));
    void nuqsRef.current?.setParams(updates);
  }, []);

  const parsedFilters = localFilters;

  const activeFromVal = parsedFilters.from ?? minYear;
  const activeToVal = parsedFilters.to ?? maxYear;

  // Clamp to valid bounds
  const clampedFrom = Math.max(minYear, Math.min(maxYear, activeFromVal));
  const clampedTo = Math.max(clampedFrom, Math.min(maxYear, activeToVal));

  const filteredYears = useMemo(() => {
    const arr: string[] = [];
    for (let y = clampedFrom; y <= clampedTo; y++) {
      arr.push(`${y}`);
    }
    return arr;
  }, [clampedFrom, clampedTo]);

  // Dynamic bounds
  const bounds = useMemo<FilterBounds>(
    () => computeFilterBounds(donations, countryParties, minYear, maxYear),
    [minYear, maxYear, countryParties, donations],
  );

  const activePartyIds = useMemo(() => {
    if (!parsedFilters.parties) {
      return new Set<ReceiverId>(
        bounds.availableParties.map((p) => p[PartyField.Id]),
      );
    }
    return new Set<ReceiverId>(parsedFilters.parties as ReceiverId[]);
  }, [parsedFilters.parties, bounds.availableParties]);

  const activeDonationTypes = useMemo(() => {
    if (!parsedFilters.types) {
      return new Set<DonationType>(bounds.availableDonationTypes);
    }
    return new Set<DonationType>(parsedFilters.types);
  }, [parsedFilters.types, bounds.availableDonationTypes]);

  const activeDonorTypes = useMemo(() => {
    if (!parsedFilters.donorTypes) {
      return new Set<DonorType>(bounds.availableDonorTypes);
    }
    return new Set<DonorType>(parsedFilters.donorTypes);
  }, [parsedFilters.donorTypes, bounds.availableDonorTypes]);

  const isFiltered =
    clampedFrom !== minYear ||
    clampedTo !== maxYear ||
    parsedFilters.parties !== null ||
    parsedFilters.types !== null ||
    parsedFilters.donorTypes !== null;

  const filteredParties = useMemo(() => {
    return Array.from(activePartyIds) as string[];
  }, [activePartyIds]);

  // Fast predicate compiler
  const filterDonation = useCallback(
    (donation: Donation): boolean => {
      // 1. Year range filter
      const year = parseInt(donationYear(donation), 10);
      if (year < clampedFrom || year > clampedTo) return false;

      // 2. Party filter
      if (parsedFilters.parties !== null) {
        const receiver = donation[DonationField.Receiver];
        if (!activePartyIds.has(receiver)) return false;
      }

      // 3. Donation Type filter
      if (parsedFilters.types !== null) {
        const type = donation[DonationField.DonationType] ?? DonationType.Money;
        if (!activeDonationTypes.has(type)) return false;
      }

      // 4. Donor Type filter
      if (parsedFilters.donorTypes !== null) {
        const type = donation[DonationField.DonorType] ?? DonorType.Other;
        if (!activeDonorTypes.has(type)) return false;
      }

      return true;
    },
    [
      clampedFrom,
      clampedTo,
      parsedFilters.parties,
      activePartyIds,
      parsedFilters.types,
      activeDonationTypes,
      parsedFilters.donorTypes,
      activeDonorTypes,
    ],
  );

  // Filter donations list & calculate stats in a single, high-performance O(N) loop
  const { filteredDonations, stats } = useMemo(() => {
    const filtered: Donation[] = [];
    let total = 0;
    const perYear: Record<number, number> = {};
    const perParty: Record<ReceiverId, number> = {};

    for (let i = 0; i < donations.length; i++) {
      const d = donations[i];
      if (filterDonation(d)) {
        filtered.push(d);
        const amount = d[DonationField.Amount];
        total += amount;

        const yr = parseInt(donationYear(d), 10);
        perYear[yr] = (perYear[yr] || 0) + amount;

        const receiver = d[DonationField.Receiver];
        perParty[receiver] = (perParty[receiver] || 0) + amount;
      }
    }

    return {
      filteredDonations: filtered,
      stats: {
        totalAmount: total,
        donationCount: filtered.length,
        amountPerYear: perYear,
        amountPerParty: perParty,
      },
    };
  }, [donations, filterDonation]);

  // Controls implementation
  const setYearRange = useCallback(
    (fromVal: number, toVal: number) => {
      const isFullRange = fromVal <= minYear && toVal >= maxYear;
      updateFilter({
        from: isFullRange ? null : fromVal,
        to: isFullRange ? null : toVal,
      });
    },
    [minYear, maxYear, updateFilter],
  );

  const toggleParty = useCallback(
    (partyId: ReceiverId) => {
      let next: Set<ReceiverId>;
      if (!localFilters.parties) {
        next = new Set(
          bounds.availableParties
            .map((p) => p[PartyField.Id])
            .filter((id) => id !== partyId),
        );
      } else {
        next = new Set(localFilters.parties as ReceiverId[]);
        if (next.has(partyId)) {
          next.delete(partyId);
        } else {
          next.add(partyId);
        }
      }
      const val =
        next.size === bounds.availableParties.length ? null : Array.from(next);
      updateFilter({ parties: val });
    },
    [localFilters.parties, bounds.availableParties, updateFilter],
  );

  const toggleDonationType = useCallback(
    (type: DonationType) => {
      let next: Set<DonationType>;
      if (!localFilters.types) {
        next = new Set(bounds.availableDonationTypes.filter((t) => t !== type));
      } else {
        next = new Set(localFilters.types);
        if (next.has(type)) {
          next.delete(type);
        } else {
          next.add(type);
        }
      }
      const val =
        next.size === bounds.availableDonationTypes.length
          ? null
          : Array.from(next);
      updateFilter({ types: val });
    },
    [localFilters.types, bounds.availableDonationTypes, updateFilter],
  );

  const setSelectedParties = useCallback(
    (partyIds: ReceiverId[] | null) => {
      const val =
        partyIds === null
          ? null
          : partyIds.length === bounds.availableParties.length
            ? null
            : partyIds;
      updateFilter({ parties: val });
    },
    [bounds.availableParties.length, updateFilter],
  );

  const setSelectedDonationTypes = useCallback(
    (typesVal: DonationType[] | null) => {
      const val =
        typesVal === null
          ? null
          : typesVal.length === bounds.availableDonationTypes.length
            ? null
            : typesVal;
      updateFilter({ types: val });
    },
    [bounds.availableDonationTypes.length, updateFilter],
  );

  const toggleDonorType = useCallback(
    (type: DonorType) => {
      let next: Set<DonorType>;
      if (!localFilters.donorTypes) {
        next = new Set(bounds.availableDonorTypes.filter((t) => t !== type));
      } else {
        next = new Set(localFilters.donorTypes);
        if (next.has(type)) {
          next.delete(type);
        } else {
          next.add(type);
        }
      }
      const val =
        next.size === bounds.availableDonorTypes.length
          ? null
          : Array.from(next);
      updateFilter({ donorTypes: val });
    },
    [localFilters.donorTypes, bounds.availableDonorTypes, updateFilter],
  );

  const setSelectedDonorTypes = useCallback(
    (typesVal: DonorType[] | null) => {
      const val =
        typesVal === null
          ? null
          : typesVal.length === bounds.availableDonorTypes.length
            ? null
            : typesVal;
      updateFilter({ donorTypes: val });
    },
    [bounds.availableDonorTypes.length, updateFilter],
  );

  const resetFilters = useCallback(() => {
    updateFilter({
      from: null,
      to: null,
      parties: null,
      types: null,
      donorTypes: null,
    });
  }, [updateFilter]);

  const activeFilters = useMemo<FilterState>(
    () => ({
      fromYear: clampedFrom,
      toYear: clampedTo,
      activePartyIds,
      activeDonationTypes,
      activeDonorTypes,
    }),
    [
      clampedFrom,
      clampedTo,
      activePartyIds,
      activeDonationTypes,
      activeDonorTypes,
    ],
  );

  const hasFilterSections = useMemo(() => {
    const hasYears = bounds.minYear < bounds.maxYear;
    const hasParties = bounds.availableParties.length > 1;
    const hasDonationTypes =
      hasFeature(countryConfig, Features.DonationType) &&
      bounds.availableDonationTypes.length > 1;
    const hasDonorTypes =
      hasFeature(countryConfig, Features.DonorType) &&
      bounds.availableDonorTypes.length > 1;

    return hasYears || hasParties || hasDonationTypes || hasDonorTypes;
  }, [bounds, countryConfig]);

  const value = useMemo<FilterContextValue>(
    () => ({
      state: {
        filteredDonations,
        filteredYears,
        filteredParties,
        activeFilters,
        bounds,
        stats,
        isFiltered,
        isOpen,
        yearStats,
      },
      actions: {
        setYearRange,
        toggleParty,
        toggleDonationType,
        setSelectedParties,
        setSelectedDonationTypes,
        toggleDonorType,
        setSelectedDonorTypes,
        resetFilters,
        setIsOpen,
        setYearStats,
        setAvailableRange,
        setDonations,
      },
      meta: {
        accentColor,
        hasFilterSections,
      },
    }),
    [
      filteredDonations,
      filteredYears,
      filteredParties,
      activeFilters,
      bounds,
      stats,
      isFiltered,
      isOpen,
      yearStats,
      setYearRange,
      toggleParty,
      toggleDonationType,
      setSelectedParties,
      setSelectedDonationTypes,
      toggleDonorType,
      setSelectedDonorTypes,
      resetFilters,
      setIsOpen,
      setYearStats,
      setAvailableRange,
      setDonations,
      accentColor,
      hasFilterSections,
    ],
  );

  return (
    <FilterContext value={value}>
      {children}
      <Suspense fallback={null}>
        <FilterNuqsSync ref={nuqsRef} onParamsChange={onParamsChange} />
      </Suspense>
    </FilterContext>
  );
};
