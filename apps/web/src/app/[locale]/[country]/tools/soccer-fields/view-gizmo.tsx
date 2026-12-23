"use client";

import { cn } from "@donationwatch/ui/lib/utils";
import { useEffect, useRef } from "react";

import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";

import { useField } from "./field-context";

/** Distance of the knobs from the middle, in pixels. */
const ARM = 27;
/** A drag across the gizmo is half a turn. */
const DRAG_TURN = Math.PI / 80;
const CLICK_DISTANCE = 4;
/** A low view still shows the areas and not only the first row of balls. */
const SIDE_PITCH = 20;

type Direction = readonly [x: number, y: number, z: number];

/** One knob per side from where the camera can look at the field. */
const KNOBS = [
  { id: "top", direction: [0, 1, 0], pitch: 88, yaw: undefined },
  { id: "side", direction: [0, 0, 1], pitch: SIDE_PITCH, yaw: 0 },
  { id: "other_side", direction: [0, 0, -1], pitch: SIDE_PITCH, yaw: Math.PI },
  { id: "goal", direction: [-1, 0, 0], pitch: SIDE_PITCH, yaw: -Math.PI / 2 },
  {
    id: "other_goal",
    direction: [1, 0, 0],
    pitch: SIDE_PITCH,
    yaw: Math.PI / 2,
  },
] as const satisfies readonly {
  id: string;
  direction: Direction;
  pitch: number;
  yaw: number | undefined;
}[];

/** Where a direction points in the picture, and how close it is to the eye. */
const project = ([x, y, z]: Direction, yaw: number, pitch: number) => {
  const angle = (pitch * Math.PI) / 180;
  const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
  const [up, flat] = [Math.sin(angle), Math.cos(angle)];
  return {
    x: x * cos - z * sin,
    y: x * sin * up - y * flat + z * cos * up,
    near: x * sin * flat + y * up + z * cos * flat,
  };
};

/**
 * Shows how the camera is turned, like the axes in a 3D editor. A drag turns
 * the camera, and a press on a knob looks from that side.
 */
export const ViewGizmo = () => {
  const { engine } = useField();
  const t = useTranslations("soccer_fields.gizmo");
  const knobs = useRef<(HTMLButtonElement | null)[]>([]);
  const lines = useRef<(SVGLineElement | null)[]>([]);
  const drag = useRef<{ x: number; y: number; moved: number } | null>(null);
  const wasDragged = useRef(false);

  useEffect(() => {
    engine.setGizmo((yaw, pitch) => {
      const top = project(KNOBS[0].direction, yaw, pitch);
      KNOBS.forEach(({ direction }, i) => {
        const { x, y, near } = project(direction, yaw, pitch);
        const knob = knobs.current[i];
        const line = lines.current[i];
        if (knob) {
          const size = 0.82 + 0.18 * near;
          knob.style.transform = `translate(${(x * ARM).toFixed(1)}px, ${(y * ARM).toFixed(1)}px) scale(${size.toFixed(2)})`;
          knob.style.zIndex = String(Math.round(near * 10) + 10);
          knob.style.opacity = near < -0.15 ? "0.45" : "1";
          // nobody can press a knob that lies behind the one on top
          const apart = Math.hypot(x - top.x, y - top.y) * ARM;
          knob.style.visibility = i > 0 && apart < 15 ? "hidden" : "visible";
        }
        line?.setAttribute("x2", (x * ARM).toFixed(1));
        line?.setAttribute("y2", (y * ARM).toFixed(1));
      });
    });
    return () => engine.setGizmo(null);
  }, [engine]);

  return (
    <div
      role="group"
      aria-label={t("label")}
      title={t("label")}
      data-testid="soccer-fields-gizmo"
      className="relative mb-1 size-20 origin-top-right cursor-grab touch-none rounded-full border border-zinc-200 bg-white/90 active:cursor-grabbing max-sm:-mb-4 max-sm:scale-75 dark:border-zinc-700 dark:bg-zinc-900/90"
      onPointerDown={(event) => {
        drag.current = { x: event.clientX, y: event.clientY, moved: 0 };
        wasDragged.current = false;
      }}
      onPointerMove={(event) => {
        const last = drag.current;
        if (!last) return;
        const dx = event.clientX - last.x;
        const dy = event.clientY - last.y;
        last.moved += Math.hypot(dx, dy);
        last.x = event.clientX;
        last.y = event.clientY;
        if (last.moved < CLICK_DISTANCE) return;
        // a capture from the start would keep the click from the knobs
        event.currentTarget.setPointerCapture(event.pointerId);
        wasDragged.current = true;
        engine.rotateBy(-dx * DRAG_TURN, dy * DRAG_TURN);
      }}
      onPointerUp={() => {
        drag.current = null;
      }}
      onPointerCancel={() => {
        drag.current = null;
      }}
    >
      <svg
        viewBox="-40 -40 80 80"
        className="pointer-events-none absolute inset-0 size-full"
        aria-hidden="true"
      >
        {KNOBS.map(({ id }, i) => (
          <line
            key={id}
            ref={(element) => {
              lines.current[i] = element;
            }}
            strokeWidth="2"
            className="stroke-zinc-300 dark:stroke-zinc-600"
          />
        ))}
      </svg>
      {KNOBS.map(({ id, pitch, yaw }, i) => (
        <button
          key={id}
          ref={(element) => {
            knobs.current[i] = element;
          }}
          type="button"
          aria-label={t(id)}
          title={t(id)}
          className="group absolute top-1/2 left-1/2 -mt-3 -ml-3 grid size-6 cursor-pointer place-items-center rounded-full outline-none"
          onClick={() => {
            if (wasDragged.current) return;
            // a second press looks from the opposite side
            const isThere = yaw !== undefined && engine.looksFrom(pitch, yaw);
            engine.turnTo(pitch, isThere ? yaw + Math.PI : yaw);
          }}
        >
          <span
            className={cn(
              "group-hover:ring-primary-400 group-focus-visible:ring-ring size-3.5 rounded-full group-hover:ring-2 group-focus-visible:ring-2",
              id === "top"
                ? "bg-primary-700 dark:bg-primary-400"
                : "border-2 border-zinc-500 bg-white dark:border-zinc-400 dark:bg-zinc-900",
            )}
          />
        </button>
      ))}
    </div>
  );
};
