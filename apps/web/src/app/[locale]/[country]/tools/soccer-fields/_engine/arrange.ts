import type { Arrival, FieldResponse } from "./messages";

import { BALL_RADIUS, BALLS_PER_FIELD, COLUMNS, FIELD } from "../measure";
import {
  createRandom,
  type FieldPlan,
  fillFields,
  type Point,
  slotPosition,
} from "./layout";
import {
  BOX_SIZE,
  FLIGHT_SIZE,
  PATCH_MASK,
  SEAM_BIT,
  TIME_SHIFT,
  TIME_STEP,
} from "./messages";

/** Where the balls are before they move to a new plan. */
export interface Before {
  plan: FieldPlan;
  /** The slot of each ball. */
  homes: Uint32Array;
  /** Places of balls that lie somewhere else. */
  loose: ReadonlyMap<number, readonly [x: number, y: number, z: number]>;
}

/** What the balls stand for, by patch. */
export interface PatchContent {
  patchBalls: Uint32Array;
  /** 1 for patches of donations that are smaller than a ball. */
  isBundle: Uint8Array;
  parties: Uint8Array;
}

export interface Arrangement {
  homes: Uint32Array<ArrayBuffer>;
  /** The ball plus one in each slot. */
  slots: Uint32Array<ArrayBuffer>;
  message: Omit<Extract<FieldResponse, { type: "arranged" }>, "type" | "run">;
}

const MOMENTS = 256;
const toMoment = (seconds: number) =>
  Math.min(MOMENTS - 1, Math.max(0, Math.round(seconds / TIME_STEP)));

/** The patch of each ball. */
export const patchesOfBalls = (patchBalls: Uint32Array): Uint32Array => {
  let balls = 0;
  for (const count of patchBalls) balls += count;
  const patches = new Uint32Array(balls);
  let at = 0;
  patchBalls.forEach((count, patch) => {
    patches.fill(patch, at, at + count);
    at += count;
  });
  return patches;
};

/** The first balls fall here: in the middle, but not between two fields. */
export const pourCenter = ({ covered, fields }: FieldPlan): Point => {
  if (fields.length > 1) {
    const { x, z } = fields[Math.floor(fields.length / 2)];
    return { x: x + FIELD.length / 2, z: z + FIELD.width / 2 };
  }
  return {
    x: (covered.minX + covered.maxX) / 2,
    z: (covered.minZ + covered.maxZ) / 2,
  };
};

const pourSeconds = (balls: number) =>
  Math.min(3.4, 1.4 + Math.log10(Math.max(10, balls)) * 0.4);

/** Tiles with fewer balls would be nothing but seam. */
const MIN_SEAM_BALLS = 8;

/** Marks the last balls of a tile before the next one of the same party. */
const markSeams = (
  cells: Uint32Array,
  { patchBalls, isBundle, parties }: PatchContent,
): void => {
  const patchAt = (cell: number) => (cells[cell] & PATCH_MASK) - 1;
  for (let cell = 0; cell < cells.length; cell++) {
    const patch = patchAt(cell);
    if (patch < 0 || isBundle[patch] || patchBalls[patch] < MIN_SEAM_BALLS) {
      continue;
    }
    const isAtSeam = [cell + 1, cell + COLUMNS].some((next) => {
      const other = next < cells.length ? patchAt(next) : -1;
      return other >= 0 && other !== patch && parties[other] === parties[patch];
    });
    if (isAtSeam) cells[cell] = (cells[cell] | SEAM_BIT) >>> 0;
  }
};

/** Decides for each ball where it goes, when it starts and when it lands. */
export const arrange = (
  plan: FieldPlan,
  { patchBalls, isBundle, parties }: PatchContent,
  patches: Uint32Array,
  before: Before | null,
  arrival: Arrival,
  maxFlights: number,
): Arrangement => {
  const { fields, balls } = plan;
  const homes = fillFields(plan, patchBalls, isBundle);
  const slots = new Uint32Array(fields.length * BALLS_PER_FIELD);
  const cells = new Uint32Array(slots.length);
  const leaving =
    arrival === "move" && before
      ? new Uint32Array(before.plan.fields.length * BALLS_PER_FIELD)
      : null;
  const random = createRandom(7);
  const histogram = new Uint32Array(MOMENTS);
  const center = pourCenter(plan);
  const { covered } = plan;
  const reach =
    Math.hypot(covered.maxX - covered.minX, covered.maxZ - covered.minZ) / 2;
  const width = covered.maxX - covered.minX + covered.maxZ - covered.minZ;
  const spread = pourSeconds(balls);

  const looseCount = before?.loose.size ?? 0;
  const stride = Math.max(
    1,
    Math.ceil(balls / Math.max(1, maxFlights - looseCount)),
  );
  const flights: number[] = [];
  const boxes = new Float32Array(patchBalls.length * BOX_SIZE);
  for (let i = 0; i < boxes.length; i += BOX_SIZE) {
    boxes.set([Infinity, Infinity, -Infinity, -Infinity], i);
  }
  let seconds = 0;

  for (let ball = 0; ball < balls; ball++) {
    const slot = homes[ball];
    const patch = patches[ball];
    slots[slot] = ball + 1;
    const to = slotPosition(fields, slot);
    const box = patch * BOX_SIZE;
    boxes[box] = Math.min(boxes[box], to.x - BALL_RADIUS);
    boxes[box + 1] = Math.min(boxes[box + 1], to.z - BALL_RADIUS);
    boxes[box + 2] = Math.max(boxes[box + 2], to.x + BALL_RADIUS);
    boxes[box + 3] = Math.max(boxes[box + 3], to.z + BALL_RADIUS);
    if (arrival === "still") {
      cells[slot] = patch + 1;
      histogram[0]++;
      continue;
    }
    let start: number;
    let duration: number;

    if (leaving && before) {
      const old = before.homes[ball];
      const loose = before.loose.get(ball);
      const from = loose ?? null;
      const oldPlace = slotPosition(before.plan.fields, old);
      const x = from ? from[0] : oldPlace.x;
      const z = from ? from[2] : oldPlace.z;
      const distance = Math.hypot(x - to.x, z - to.z);
      if (!loose && distance < BALL_RADIUS) {
        cells[slot] = patch + 1;
        histogram[0]++;
        continue;
      }
      const wave = (to.x - covered.minX + to.z - covered.minZ) / width;
      start = 0.9 * wave + 0.35 * random();
      duration = 0.7 + Math.min(0.5, distance * 0.008);
      if (!loose) {
        leaving[old] = ((toMoment(start) << TIME_SHIFT) | (patch + 1)) >>> 0;
      }
      if (loose || ball % stride === 0) {
        const height = Math.min(9, 0.35 + distance * 0.16);
        const y = from ? from[1] : BALL_RADIUS;
        flights.push(x, y, z, to.x, to.z, patch, start, duration, height);
        flights.push(loose ? 1 : 0);
      }
    } else {
      const distance = Math.hypot(to.x - center.x, to.z - center.z) / reach;
      start = spread * (0.8 * distance ** 0.8 + 0.2 * random());
      duration = 0.95 + 0.25 * random();
      if (ball % stride === 0) {
        const height = Math.max(4, reach * 0.32) * (0.8 + 0.4 * random());
        flights.push(to.x, height, to.z, to.x, to.z, patch, start, duration);
        flights.push(height, 0);
      }
    }
    const moment = toMoment(start + duration);
    cells[slot] = ((moment << TIME_SHIFT) | (patch + 1)) >>> 0;
    histogram[moment]++;
    seconds = Math.max(seconds, start + duration);
  }

  markSeams(cells, { patchBalls, isBundle, parties });

  let sum = 0;
  const landed = Float32Array.from(histogram, (count) => {
    sum += count;
    return sum / Math.max(1, balls);
  });
  return {
    homes,
    slots,
    message: {
      cells,
      leaving,
      flights: Float32Array.from(flights),
      boxes,
      landed,
      seconds: seconds + TIME_STEP,
    },
  };
};

/** Number of balls in a list of flights. */
export const flightCount = (flights: Float32Array): number =>
  flights.length / FLIGHT_SIZE;
