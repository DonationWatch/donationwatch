"use client";

import type { Donation, ReceiverId } from "@donationwatch/core/types/donation";
import type { ReactNode } from "react";

import { DonationField } from "@donationwatch/core/types/donation";
import { PartyField } from "@donationwatch/core/types/party";
import { formatCompactCountryCurrency } from "@donationwatch/core/utils/formatter";
import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  useParties,
  useRequiredCountryConfig,
} from "@/components/providers/country-provider";
import { useDonationsByYears } from "@/hooks/use-api";
import { useBrowserBasedLocale } from "@/hooks/use-browser-based-locale";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";
import { useDarkColorScheme, useMediaQuery } from "@/hooks/use-media-query";

import type { Ground } from "./_engine/layout";
import type { FieldView } from "./_engine/views";

import { type FieldContent, FieldEngine } from "./_engine/engine";
import { type BallSet, buildPatches } from "./_engine/patches";
import { useFieldParams } from "./field-params";
import { fieldTheme, OTHER_PARTIES_COLOR } from "./field-theme";
import { measureBall } from "./measure";

/** One party on the field, ready to show. */
export interface FieldParty {
  /** `null` for the smaller parties together. */
  id: ReceiverId | null;
  name: string;
  color: string;
  sum: number;
}

export interface FieldLayout {
  view: FieldView;
  parts: number[];
  /** The covered part of the field, when the picture does not show it all. */
  covered: Ground | null;
}

interface FieldContextValue {
  engine: FieldEngine;
  /** `null` while the first donations load. */
  set: BallSet | null;
  parties: FieldParty[];
  state: {
    isLoading: boolean;
    hasError: boolean;
    /** `null` until the browser has tried to draw. */
    isSupported: boolean | null;
    /** The parts of the field with a name: parties, or halves of the money. */
    layout: FieldLayout;
    /** Donations with a name on the field. */
    tiles: number[];
    /** The reader moved the camera, or some of the balls. */
    isCameraMoved: boolean;
    isMessy: boolean;
    hovered: number | null;
    selected: number | null;
    /** The selected balls lie in the left half of the picture. */
    isOnLeft: boolean;
    /** The source has nothing for these years and parties. */
    isEmpty: boolean;
  };
  actions: {
    select: (patch: number | null) => void;
    setSupported: (isSupported: boolean) => void;
  };
}

const FieldContext = createContext<FieldContextValue | null>(null);

export const useField = (): FieldContextValue => {
  const context = use(FieldContext);
  if (!context) throw new Error("useField must be used within FieldProvider");
  return context;
};

/**
 * The balls of the selected years and parties. Keeps the last ones while the
 * next years load.
 */
const useBallSet = () => {
  const {
    state: { years, selectedPartyIds },
  } = useFieldParams();
  const country = useRequiredCountryConfig();
  const { data, error, isLoading } = useDonationsByYears(country, years);
  const [shown, setShown] = useState<Donation[]>();
  // while the years arrive one by one, `data` only has some of them
  if (!isLoading && !error && data !== shown) setShown(data);
  const { ballValue } = measureBall(country);
  const set = useMemo(() => {
    if (!shown) return null;
    const donations =
      selectedPartyIds.size === 0
        ? shown
        : shown.filter((donation) =>
            selectedPartyIds.has(donation[DonationField.Receiver]),
          );
    return buildPatches(donations, ballValue);
  }, [shown, selectedPartyIds, ballValue]);
  return { set, isLoading, hasError: !!error };
};

const useFieldParties = (set: BallSet | null): FieldParty[] => {
  const all = useParties();
  const t = useTranslations("soccer_fields");
  return useMemo(
    () =>
      (set?.parties ?? []).map(({ id, sum }) => {
        const party = all.find((candidate) => candidate[PartyField.Id] === id);
        return {
          id,
          sum,
          name: party ? party[PartyField.Short] : t("other_parties"),
          color: party ? party[PartyField.Color] : OTHER_PARTIES_COLOR,
        };
      }),
    [set, all, t],
  );
};

/** Name and color of a party that got money, also of the smaller ones. */
export const useReceivers = () => {
  const all = useParties();
  return (id: ReceiverId | null) => {
    const party = all.find((candidate) => candidate[PartyField.Id] === id);
    return party
      ? { name: party[PartyField.Short], color: party[PartyField.Color] }
      : null;
  };
};

/**
 * Creates the engine once and mirrors its events into React state. It sits
 * above the card, so the field survives the move to the fullscreen dialog.
 */
export const FieldProvider = ({ children }: { children: ReactNode }) => {
  const {
    state: { view },
  } = useFieldParams();
  const country = useRequiredCountryConfig();
  const locale = useBrowserBasedLocale();
  const dark = useDarkColorScheme();
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const [isPhone] = useState(
    () => window.matchMedia("(pointer: coarse), (max-width: 767px)").matches,
  );

  const [isSupported, setSupported] = useState<boolean | null>(null);
  const [layout, setLayout] = useState<FieldLayout>({
    view,
    parts: [],
    covered: null,
  });
  const [tiles, setTiles] = useState<number[]>([]);
  const [change, setChange] = useState({
    isCameraMoved: false,
    isMessy: false,
  });
  const [hovered, setHovered] = useState<number | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [isOnLeft, setIsOnLeft] = useState(false);

  const { set, isLoading, hasError } = useBallSet();
  const parties = useFieldParties(set);

  const formatAmount = useCallback(
    (amount: number) => formatCompactCountryCurrency(locale, amount, country),
    [locale, country],
  );
  const [engine] = useState(
    () =>
      new FieldEngine(
        {
          onHover: setHovered,
          onSelect: (patch, isLeft) => {
            setSelected(patch);
            setIsOnLeft(isLeft);
          },
          onReady: setSupported,
          onLayout: (shown, parts, covered) =>
            setLayout({ view: shown, parts, covered }),
          onTiles: setTiles,
          onChange: (next) =>
            setChange((last) =>
              last.isMessy === next.isMessy &&
              last.isCameraMoved === next.isCameraMoved
                ? last
                : next,
            ),
        },
        fieldTheme(dark),
        formatAmount,
        reducedMotion,
        isPhone,
      ),
  );

  const content = useMemo<FieldContent | null>(
    () => set && { set, colors: parties.map(({ color }) => color) },
    [set, parties],
  );

  useEffect(() => engine.setView(view), [engine, view]);
  useEffect(() => {
    if (content) engine.setContent(content);
  }, [engine, content]);
  useEffect(() => engine.setSelected(selected), [engine, selected]);
  useEffect(() => engine.setTheme(fieldTheme(dark)), [engine, dark]);
  useEffect(() => engine.setFormat(formatAmount), [engine, formatAmount]);
  useEffect(
    () => engine.setReducedMotion(reducedMotion),
    [engine, reducedMotion],
  );

  const value = useMemo<FieldContextValue>(
    () => ({
      engine,
      set,
      parties,
      state: {
        isLoading,
        hasError,
        isSupported,
        layout,
        tiles,
        ...change,
        hovered,
        selected,
        isOnLeft,
        isEmpty: set !== null && set.balls === 0,
      },
      actions: {
        select: setSelected,
        setSupported,
      },
    }),
    [
      engine,
      set,
      parties,
      isLoading,
      hasError,
      isSupported,
      layout,
      tiles,
      change,
      hovered,
      selected,
      isOnLeft,
    ],
  );

  return <FieldContext value={value}>{children}</FieldContext>;
};
