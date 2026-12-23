import type { FieldPlan } from "./layout";

/** Numbers per loose ball: position, rotation (x, y, z, w) and patch. */
export const POSE_SIZE = 8;
/** Numbers per flying ball, see `Flights`. */
export const FLIGHT_SIZE = 10;
/** Numbers per patch, see `boxes`. */
export const BOX_SIZE = 4;
/** Slots know in steps of this length when their ball comes or goes. */
export const TIME_STEP = 0.02;
/**
 * A cell holds the patch plus one in 23 bits, one bit for a seam to the next
 * tile, and a time in the 8 bits above.
 */
export const TIME_SHIFT = 24;
export const SEAM_BIT = 1 << 23;
export const PATCH_MASK = SEAM_BIT - 1;

export type Arrival = "pour" | "move" | "still";

/** The invisible foot that pushes balls away. */
export interface Foot {
  x: number;
  z: number;
  radius: number;
}

export type FieldRequest =
  | {
      type: "load";
      patchBalls: Uint32Array;
      /** 1 for patches of donations that are smaller than a ball. */
      isBundle: Uint8Array;
      /** The party of each patch. */
      parties: Uint8Array;
      maxLoose: number;
    }
  | {
      type: "arrange";
      run: number;
      plan: FieldPlan;
      arrival: Arrival;
      maxFlights: number;
    }
  | {
      type: "step";
      run: number;
      seconds: number;
      foot: Foot | null;
      /** An old answer to write the next one into. */
      buffer: Float32Array<ArrayBuffer> | null;
    }
  | {
      type: "kick";
      x: number;
      z: number;
      radius: number;
      speed: number;
      /** The balls fly in this direction. */
      goal: { x: number; z: number };
    };

/**
 * Balls on the way to their slot, `FLIGHT_SIZE` numbers each: from (x, y, z),
 * to (x, z), patch, start, seconds, height, and 1 if it shows before it starts.
 */
export type Flights = Float32Array<ArrayBuffer>;

export type FieldResponse =
  | {
      type: "arranged";
      run: number;
      /** What lies in each slot, and from when on. */
      cells: Uint32Array<ArrayBuffer>;
      /** What lay in each slot, and until when. */
      leaving: Uint32Array<ArrayBuffer> | null;
      flights: Flights;
      /** The ground below each patch, `BOX_SIZE` numbers: x and z, from and to. */
      boxes: Float32Array<ArrayBuffer>;
      /** Share of the balls that have landed after each time step. */
      landed: Float32Array<ArrayBuffer>;
      seconds: number;
    }
  | {
      type: "stepped";
      run: number;
      count: number;
      poses: Float32Array<ArrayBuffer>;
      /** Slots that lost their ball since the last answer. */
      emptied: Uint32Array<ArrayBuffer>;
      isResting: boolean;
    };
