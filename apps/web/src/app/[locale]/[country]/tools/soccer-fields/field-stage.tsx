"use client";

import type { PointerEvent } from "react";

import {
  formatCompactCountryCurrency,
  formatNumber,
} from "@donationwatch/core/utils/formatter";
import { Button } from "@donationwatch/ui/components/button";
import { cn } from "@donationwatch/ui/lib/utils";
import { Football, Minus, Plus } from "lucide-react";
import { useEffect, useRef } from "react";

import { useExpandableCardContext } from "@/components/layout/expandable-card";
import Loading from "@/components/loading/loading";
import { PartyColorDot } from "@/components/parties/party-color-dot";
import { useRequiredCountryConfig } from "@/components/providers/country-provider";
import { useBrowserBasedLocale } from "@/hooks/use-browser-based-locale";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";

import type { DragMode } from "./_engine/engine";

import { DonationCard } from "./donation-card";
import { STAGE_CLASS, STAGE_STYLE } from "./field-card-frame";
import { useField, useReceivers } from "./field-context";
import { plateBorder } from "./field-theme";
import { FIELD } from "./measure";
import { ViewGizmo } from "./view-gizmo";

const MAX_PIXEL_RATIO = 2;
const ZOOM_STEP = 2;
/** Wheel events closer together than this belong to one movement. */
const WHEEL_PAUSE_MS = 220;
/** Some mice count in lines. */
const LINE_PIXELS = 33;

/** Pointer position relative to the stage. */
const stagePoint = (
  stage: Element,
  event: { clientX: number; clientY: number },
) => {
  const box = stage.getBoundingClientRect();
  return [event.clientX - box.left, event.clientY - box.top] as const;
};

/** Right button: rotate. Middle button or Shift: move. Left button: play. */
const dragMode = ({
  button,
  ctrlKey,
  shiftKey,
}: PointerEvent<HTMLElement>): DragMode => {
  // on a Mac, Ctrl and the left button are the right button
  if (button === 2 || (button === 0 && ctrlKey)) return "rotate";
  return button === 1 || shiftKey ? "pan" : "auto";
};

/** The field with everything that floats on it. */
export const FieldStage = ({ label }: { label: string }) => {
  const {
    engine,
    set,
    state: { hovered, isLoading, isSupported },
    actions: { setSupported },
  } = useField();
  const {
    state: { isExpanded },
  } = useExpandableCardContext();
  const stageRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const stage = stageRef.current;
    const host = hostRef.current;
    if (!stage || !host) return;
    if (!engine.attach(host)) {
      setSupported(false);
      return;
    }
    const resizeObserver = new ResizeObserver(() => {
      engine.resize(
        stage.clientWidth,
        stage.clientHeight,
        Math.min(MAX_PIXEL_RATIO, window.devicePixelRatio),
      );
    });
    resizeObserver.observe(stage);

    // Nothing runs off screen; the balls fall once the field is visible
    const visibility = new IntersectionObserver(
      ([entry]) => engine.setVisible(entry.isIntersecting),
      { threshold: 0.2 },
    );
    visibility.observe(stage);

    // Two fingers move the camera, one finger scrolls the page up and down
    const keepFingers = (event: TouchEvent) => {
      if (event.touches.length > 1) event.preventDefault();
    };
    host.addEventListener("touchstart", keepFingers, { passive: false });
    host.addEventListener("touchmove", keepFingers, { passive: false });

    // The wheel zooms, but readers who scroll past the field do not get stuck:
    // a scroll that started elsewhere goes on, and so does one down the page
    // while the picture shows everything already
    let lastWheel = 0;
    let isScroll = false;
    // a pointer that only came here because the page moved wants to go on
    let isAiming = false;
    let last = { x: -1, y: -1 };
    const followPointer = ({ clientX: x, clientY: y, target }: MouseEvent) => {
      if (x === last.x && y === last.y) return;
      last = { x, y };
      isAiming = target instanceof Node && host.contains(target);
    };
    const followScroll = () => {
      isAiming = false;
    };
    const followWheel = (event: WheelEvent) => {
      const isNew = event.timeStamp - lastWheel > WHEEL_PAUSE_MS;
      lastWheel = event.timeStamp;
      if (!isNew) return;
      const isOnField =
        event.target instanceof Node && host.contains(event.target);
      isScroll =
        !isOnField || !isAiming || (event.deltaY > 0 && engine.isZoomedOut);
    };
    const zoomByWheel = (event: WheelEvent) => {
      // a pinch on a trackpad arrives as a wheel with Ctrl
      const isPinch = event.ctrlKey || event.metaKey;
      if (isScroll && !isPinch && !isExpanded) return;
      event.preventDefault();
      const pixels =
        event.deltaMode === 0 ? event.deltaY : event.deltaY * LINE_PIXELS;
      const delta = isPinch
        ? Math.max(-25, Math.min(25, pixels)) * 0.01
        : Math.max(-240, Math.min(240, pixels)) * 0.0024;
      engine.zoom(Math.exp(-delta), ...stagePoint(stage, event));
    };
    window.addEventListener("wheel", followWheel, {
      passive: true,
      capture: true,
    });
    host.addEventListener("wheel", zoomByWheel, { passive: false });
    window.addEventListener("pointermove", followPointer, { passive: true });
    window.addEventListener("scroll", followScroll, {
      passive: true,
      capture: true,
    });

    return () => {
      resizeObserver.disconnect();
      visibility.disconnect();
      host.removeEventListener("touchstart", keepFingers);
      host.removeEventListener("touchmove", keepFingers);
      host.removeEventListener("wheel", zoomByWheel);
      window.removeEventListener("wheel", followWheel, { capture: true });
      window.removeEventListener("pointermove", followPointer);
      window.removeEventListener("scroll", followScroll, { capture: true });
      engine.detach();
    };
  }, [engine, isExpanded, setSupported]);

  const at =
    (handle: (id: number, x: number, y: number) => void) =>
    (event: PointerEvent<HTMLElement>) => {
      if (!stageRef.current) return;
      const [x, y] = stagePoint(stageRef.current, event);
      handle(event.pointerId, x, y);
    };

  return (
    <div
      className={cn(
        "relative w-full",
        isExpanded ? "flex min-h-0 flex-1 flex-col" : "",
      )}
    >
      <div
        ref={stageRef}
        data-testid="soccer-fields-stage"
        className={cn(
          "relative w-full overflow-hidden border-y border-zinc-200 bg-[#f3f5ff] select-none dark:border-zinc-700 dark:bg-[#17171c]",
          isExpanded ? "min-h-0 flex-1" : STAGE_CLASS,
        )}
        style={isExpanded ? undefined : STAGE_STYLE}
      >
        <div
          ref={hostRef}
          role="img"
          aria-label={label}
          className={cn(
            "absolute inset-0",
            isExpanded ? "touch-none" : "touch-pan-y",
            hovered === null
              ? "cursor-grab active:cursor-grabbing"
              : "cursor-pointer",
          )}
          onContextMenu={(event) => event.preventDefault()}
          onMouseDown={(event) => {
            // the middle button would start to scroll the page
            if (event.button === 1) event.preventDefault();
          }}
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            const drag = dragMode(event);
            at((id, x, y) => engine.pointerDown(id, x, y, drag))(event);
          }}
          onPointerMove={at((id, x, y) => engine.pointerMove(id, x, y))}
          onPointerUp={(event) => engine.pointerUp(event.pointerId)}
          onPointerCancel={(event) => engine.pointerUp(event.pointerId, true)}
          onPointerLeave={() => engine.pointerLeave()}
          onDoubleClick={(event) => {
            if (!stageRef.current) return;
            engine.zoom(
              ZOOM_STEP * 1.5,
              ...stagePoint(stageRef.current, event),
            );
          }}
        />
        <BallKey />
        <Names />
        <HoverTip />
        <ZoomButtons />
        <FieldInset />
        {!set || isLoading || isSupported === null ? (
          <div className="pointer-events-none absolute inset-0 grid place-items-center">
            <Loading />
          </div>
        ) : null}
      </div>
      <DonationCard />
    </div>
  );
};

/** The whole field at the same size for all years, with the covered part. */
const FieldInset = () => {
  const {
    state: { layout },
  } = useField();
  const { covered } = layout;
  if (!covered) return null;
  const { length, width, penaltyDepth, penaltyWidth, circle } = FIELD;
  const areaTop = (width - penaltyWidth) / 2;
  return (
    <svg
      viewBox={`-4 -4 ${length + 8} ${width + 8}`}
      aria-hidden="true"
      className="pointer-events-none absolute top-3 left-3 w-28 rounded-md border border-zinc-200 bg-[#a5d6ae] sm:w-36 dark:border-zinc-700 dark:bg-[#1f4634]"
    >
      <g
        className="fill-none stroke-white dark:stroke-[#a9cdb9]"
        strokeWidth="0.8"
      >
        <rect width={length} height={width} />
        <path d={`M${length / 2} 0v${width}`} />
        <circle cx={length / 2} cy={width / 2} r={circle} />
        {[0, length - penaltyDepth].map((x) => (
          <rect
            key={x}
            x={x}
            y={areaTop}
            width={penaltyDepth}
            height={penaltyWidth}
          />
        ))}
      </g>
      <rect
        x={covered.minX}
        y={covered.minZ}
        width={covered.maxX - covered.minX}
        height={covered.maxZ - covered.minZ}
        className="fill-zinc-950 dark:fill-white"
      />
    </svg>
  );
};

/** Outline buttons are see-through, but here colorful balls lie below them. */
const ZOOM_BUTTON =
  "bg-white/90 hover:bg-white dark:bg-zinc-900/90 dark:hover:bg-zinc-900";

const ZoomButtons = () => {
  const { engine } = useField();
  const t = useTranslations("soccer_fields");
  return (
    <div className="absolute top-3 right-3 z-10 flex flex-col items-end gap-1">
      <ViewGizmo />
      <Button
        variant="outline"
        size="icon-lg"
        className={ZOOM_BUTTON}
        aria-label={t("zoom.in")}
        title={t("zoom.in")}
        onClick={() => engine.zoom(ZOOM_STEP)}
      >
        <Plus />
      </Button>
      <Button
        variant="outline"
        size="icon-lg"
        className={ZOOM_BUTTON}
        aria-label={t("zoom.out")}
        title={t("zoom.out")}
        onClick={() => engine.zoom(1 / ZOOM_STEP)}
      >
        <Minus />
      </Button>
    </div>
  );
};

/** All names on the field. */
const Names = () => {
  const { engine } = useField();
  return (
    <div
      ref={engine.setNames}
      className="pointer-events-none absolute inset-0 transition-opacity duration-300"
    >
      <HalfLine />
      <TileLabels />
      <HalfLabels />
      <PartyLabels />
      <PersonLabel />
    </div>
  );
};

const CHIP =
  "absolute top-0 left-0 rounded-md border border-zinc-200 bg-white/90 px-1.5 py-0.5 text-center text-xs/4 shadow-sm dark:border-zinc-700 dark:bg-zinc-900/90";

/** How tall the person next to the balls is. */
const PersonLabel = () => {
  const { engine } = useField();
  const t = useTranslations("soccer_fields");
  const locale = useBrowserBasedLocale();
  return (
    <div
      ref={engine.setPersonLabel}
      className={cn(CHIP, "pointer-events-none w-max font-medium tabular-nums")}
    >
      {t("person", { height: formatNumber(locale, 1.8) })}
    </div>
  );
};

/** The line from a name down to its area. */
const STEM =
  "after:absolute after:top-full after:left-[calc(50%+var(--pole,0px))] after:h-(--stem) after:w-px after:-translate-x-1/2 after:bg-zinc-500";

/** Names and sums of the parties. */
const PartyLabels = () => {
  const {
    engine,
    parties,
    state: { layout },
  } = useField();
  const country = useRequiredCountryConfig();
  const locale = useBrowserBasedLocale();
  if (layout.view !== "parties") return null;

  return layout.parts.map((index) => {
    const party = parties[index];
    // the parties of the last years stay for one render after a change
    if (!party) return null;
    return (
      <div
        key={party.id ?? "other"}
        ref={(element) => {
          engine.setLabel(index, element);
          return () => engine.setLabel(index, null);
        }}
        className={cn(
          CHIP,
          STEM,
          "flex max-w-44 items-center gap-1 whitespace-nowrap",
        )}
      >
        <PartyColorDot color={party.color} />
        <span className="truncate font-medium">{party.name}</span>
        <span className="tabular-nums">
          {formatCompactCountryCurrency(locale, party.sum, country)}
        </span>
      </div>
    );
  });
};

/** How few of the largest donations make up half of the money. */
export const useHalfTexts = () => {
  const { set } = useField();
  const t = useTranslations("soccer_fields.half");
  const locale = useBrowserBasedLocale();
  return (part: number): { first: string; second: string } | null => {
    if (!set) return null;
    const isFirst = part === 0;
    const count = isFirst ? set.halfCount : set.donationCount - set.halfCount;
    return {
      first: t(isFirst ? "first" : "second"),
      second: t(isFirst ? "largest" : "others", {
        count,
        formattedCount: formatNumber(locale, count),
      }),
    };
  };
};

/** The halves of the money are not shown while balls lie around. */
const useHalves = (): number[] => {
  const {
    state: { layout, isMessy },
  } = useField();
  return layout.view === "mixed" && !isMessy ? layout.parts : [];
};

/** The line between the halves. It runs below all names. */
const HalfLine = () => {
  const { engine } = useField();
  if (useHalves().length === 0) return null;
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 size-full"
    >
      <line
        ref={engine.setHalfLine}
        className="stroke-white transition-opacity duration-150 dark:stroke-zinc-100"
        strokeWidth="2"
        strokeDasharray="7 5"
      />
    </svg>
  );
};

const HalfLabels = () => {
  const { engine } = useField();
  const describe = useHalfTexts();
  return useHalves().map((part) => (
    <div
      key={part}
      ref={(element) => {
        engine.setLabel(part, element);
        return () => engine.setLabel(part, null);
      }}
      className={cn(CHIP, STEM, "pointer-events-none w-max")}
    >
      <span className="block font-medium">{describe(part)?.first}</span>
      <span className="block tabular-nums">{describe(part)?.second}</span>
    </div>
  ));
};

/** Donor and amount of the biggest donation in each part of the picture. */
const TileLabels = () => {
  const {
    engine,
    set,
    parties,
    state: { tiles, hovered, selected },
  } = useField();
  const t = useTranslations("soccer_fields");
  const country = useRequiredCountryConfig();
  const locale = useBrowserBasedLocale();

  return tiles.map((id) => {
    const patch = set?.patches[id];
    const color = patch && parties[patch.party]?.color;
    if (!color) return null;
    return (
      <div
        key={id}
        ref={(element) => {
          engine.setTile(id, element);
          return () => engine.setTile(id, null);
        }}
        className={cn(
          // dark in both themes, so that nobody takes a donor for a party
          "pointer-events-none absolute top-0 left-0 w-max max-w-56 rounded-lg border-2 bg-zinc-900 px-3 py-1 text-center text-[0.8125rem]/4.5 text-zinc-50 shadow-md",
          // the pole of a flag, and its foot on the tile
          "after:absolute after:top-[calc(100%+2px)] after:left-[calc(50%+var(--pole,0px))] after:h-(--stem) after:w-0.5 after:-translate-x-1/2 after:bg-white",
          "before:absolute before:top-[calc(100%+2px+var(--stem))] before:left-[calc(50%+var(--pole,0px))] before:hidden before:size-1.5 before:-translate-1/2 before:rounded-full before:bg-white data-[flag=true]:before:block",
          // the card at the pointer or of the selection says the same
          selected !== null || hovered === id ? "opacity-0" : "",
        )}
        style={{ borderColor: plateBorder(color) }}
      >
        <span className="block font-semibold tabular-nums">
          {formatCompactCountryCurrency(locale, patch.amount, country)}
        </span>
        <span className="line-clamp-2 text-balance wrap-break-word">
          {patch.donor ?? t("card.unnamed")}
        </span>
      </div>
    );
  });
};

/** What one ball stands for. */
const BallKey = () => {
  const { set } = useField();
  const t = useTranslations("soccer_fields");
  const country = useRequiredCountryConfig();
  const locale = useBrowserBasedLocale();
  if (!set) return null;
  return (
    <div className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-1.5 rounded-md border border-zinc-200 bg-white/90 py-1 pr-2 pl-1.5 text-xs dark:border-zinc-700 dark:bg-zinc-900/90">
      <Football
        className="size-5 text-zinc-600 dark:text-zinc-400"
        strokeWidth={1.5}
        aria-hidden="true"
      />
      {t("ball_key", {
        ballValue: formatCompactCountryCurrency(locale, set.ballValue, country),
      })}
    </div>
  );
};

/** Amount and donor above the balls under the pointer. */
const HoverTip = () => {
  const {
    engine,
    set,
    parties,
    state: { hovered, selected },
  } = useField();
  const t = useTranslations("soccer_fields");
  const country = useRequiredCountryConfig();
  const locale = useBrowserBasedLocale();
  const receiverOf = useReceivers();
  const patch = hovered === null ? undefined : set?.patches[hovered];
  if (!patch || hovered === selected) return null;
  const party = parties[patch.party];
  if (!party) return null;
  const receiver = receiverOf(patch.receiver) ?? party;

  return (
    <div
      ref={engine.setTip}
      className="pointer-events-none absolute top-0 left-0 z-10 w-max max-w-60 rounded-md bg-zinc-900 px-2.5 py-1.5 text-center text-[0.8125rem]/5 text-zinc-50 shadow-md ring-1 ring-white/60 dark:ring-white/40"
    >
      <div className="text-sm font-semibold tabular-nums">
        {formatCompactCountryCurrency(
          locale,
          patch.bundle?.sum ?? patch.amount,
          country,
        )}
      </div>
      {patch.bundle ? (
        t("card.bundle", { party: party.name })
      ) : (
        <>
          <div>{patch.donor ?? t("card.unnamed")}</div>
          <div className="flex items-center justify-center gap-1">
            <PartyColorDot
              color={receiver.color}
              className="border-white/60 dark:border-white/60"
            />
            {receiver.name}
          </div>
        </>
      )}
    </div>
  );
};
