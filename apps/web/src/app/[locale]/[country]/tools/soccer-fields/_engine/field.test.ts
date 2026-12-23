import type { Donation } from "@donationwatch/core/types/donation";

import { DonationField } from "@donationwatch/core/types/donation";
import { numbersSum, sumBy } from "@donationwatch/core/utils/math";
import { describe, expect, it } from "vitest";

import {
  BALL_RADIUS,
  BALLS_PER_FIELD,
  BALLS_PER_GOAL_AREA,
  BALLS_PER_PENALTY_AREA,
  measureArea,
  measureBall,
  PITCH,
  ROW_PITCH,
  FIELD,
  GOAL_DEPTH,
} from "../measure";
import { arrange, patchesOfBalls } from "./arrange";
import { BallPhysics } from "./ball-physics";
import {
  cellAtPoint,
  cellPosition,
  fillFields,
  planFields,
  slotPosition,
} from "./layout";
import { PATCH_MASK } from "./messages";
import { buildPatches } from "./patches";
import { ballOnRay } from "./pick";

const donation = (party: string, donor: string, amount: number): Donation =>
  ({
    [DonationField.Id]: `${party}-${donor}-${amount}`,
    [DonationField.Date]: "2024-01-01",
    [DonationField.DonorName]: donor,
    [DonationField.Amount]: amount,
    [DonationField.Receiver]: party,
  }) as Donation;

describe("measureBall", () => {
  it("fills a ball with about 3,000 euro coins", () => {
    expect(measureBall({ currency: "EUR" })).toEqual({
      ballValue: 3000,
      coinValue: 1,
    });
  });

  it("uses the coins of the country", () => {
    expect(measureBall({ currency: "NOK" }).ballValue).toBe(45_000);
  });
});

describe("measureArea", () => {
  it("always counts in soccer fields", () => {
    expect(measureArea(BALLS_PER_FIELD * 2)).toEqual({ fields: 2, part: null });
    expect(measureArea(BALLS_PER_FIELD / 2).fields).toBeCloseTo(0.5);
    expect(measureArea(BALLS_PER_FIELD / 100).fields).toBeCloseTo(0.01);
    expect(measureArea(100).fields).toBeNull();
  });

  it("names the small part of the field that holds the balls", () => {
    expect(measureArea(BALLS_PER_GOAL_AREA - 1).part?.id).toBe("goal_area");
    expect(measureArea(BALLS_PER_PENALTY_AREA - 1).part?.id).toBe(
      "penalty_area",
    );
  });
});

describe("buildPatches", () => {
  const set = buildPatches(
    [
      donation("a", "Big", 30_000),
      donation("a", "Big", 4_400),
      donation("a", "Small", 1_000),
      donation("b", "Big", 7_600),
      donation("b", "Tiny", 100),
    ],
    3000,
  );

  it("gives each party as many balls as its money fills", () => {
    expect(set.parties.map(({ balls }) => balls)).toEqual([12, 3]);
    expect(set.balls).toBe(15);
    const inPatches = sumBy(set.patches, ({ balls }) => balls);
    expect(inPatches).toBe(set.balls);
  });

  it("bundles donations that are smaller than a ball", () => {
    expect(set.bundledCount).toBe(2);
    expect(set.patches.filter(({ bundle }) => bundle)).toEqual([
      expect.objectContaining({ bundle: { count: 1, sum: 1000 }, party: 0 }),
    ]);
  });

  it("sums what a donor gave to each party", () => {
    expect(set.donorSums("Big")).toEqual([
      { party: 0, receiver: "a", sum: 34_400 },
      { party: 1, receiver: "b", sum: 7_600 },
    ]);
  });
});

describe("planFields and fillFields", () => {
  it.each([
    ["a few balls", [12, 3]],
    ["a goal area", [900, 700, 60]],
    ["a part of a field", [40_000, 20_000, 700]],
    ["several fields", [300_000, 90_000, 20_000]],
  ])("gives each ball a slot of its own: %s", (_, partyBalls) => {
    for (const view of ["mixed", "parties"] as const) {
      const plan = planFields(partyBalls, view, 1.6);
      const slots = fillFields(plan, Uint32Array.from(partyBalls));
      expect(new Set(slots).size).toBe(plan.balls);
      expect(Math.max(...plan.fields.map((_field, i) => i))).toBe(
        Math.ceil(plan.balls / BALLS_PER_FIELD) - 1,
      );
      let last = 0;
      for (const slot of slots) last = Math.max(last, slot);
      expect(last).toBeLessThan(plan.fields.length * BALLS_PER_FIELD);
    }
  });

  it("lays each donation as one compact tile, the biggest first", () => {
    const plan = planFields([5000], "mixed", 1.6);
    const patchBalls = Uint32Array.from([300, 100, 100, 1500, 2000, 1000]);
    const slots = fillFields(plan, patchBalls);
    const tiles = Array.from(patchBalls, (count, patch) => {
      const start = numbersSum(Array.from(patchBalls.slice(0, patch)));
      return Array.from(slots.slice(start, start + count), (slot) =>
        slotPosition(plan.fields, slot),
      );
    });
    const middles = tiles.map(
      (tile) => sumBy(tile, ({ x }) => x) / tile.length,
    );
    expect(middles[4]).toBeLessThan(middles[0]);
    for (const tile of tiles) {
      const xs = tile.map(({ x }) => x);
      const zs = tile.map(({ z }) => z);
      const area =
        (Math.max(...xs) - Math.min(...xs)) *
        (Math.max(...zs) - Math.min(...zs));
      expect(area).toBeLessThan(tile.length * PITCH * ROW_PITCH * 2.5);
    }
  });

  it("mixes the balls that small donations share", () => {
    const patchBalls = Uint32Array.from([400, 1000, 1000]);
    const isBundle = Uint8Array.from([0, 1, 1]);
    const plan = planFields([2400], "mixed", 1.6);
    const slots = fillFields(plan, patchBalls, isBundle);
    expect(new Set(slots).size).toBe(2400);
    const middle = (from: number, to: number) =>
      sumBy(
        Array.from(slots.slice(from, to)),
        (slot) => slotPosition(plan.fields, slot).x,
      ) /
      (to - from);
    expect(middle(400, 1400)).toBeCloseTo(middle(1400, 2400), 0);
    expect(middle(0, 400)).toBeLessThan(middle(400, 2400));
  });

  it("shows an empty field without donations", () => {
    const plan = planFields([], "mixed", 1.6);
    expect(plan.fields).toHaveLength(1);
    expect(fillFields(plan, new Uint32Array(0))).toHaveLength(0);
    for (const ground of [plan.covered, plan.shown]) {
      expect(Object.values(ground).every(Number.isFinite)).toBe(true);
    }
  });

  it("cuts the money in two halves", () => {
    const plan = planFields([90_000, 30_000], "mixed", 1.6);
    const slots = fillFields(plan, Uint32Array.from([90_000, 30_000]));
    const line = plan.half?.from.x ?? 0;
    const left = slots.filter((slot) => {
      return slotPosition(plan.fields, slot).x < line;
    });
    expect(left.length / plan.balls).toBeCloseTo(0.5, 2);
  });

  it("finds the slot below a point again", () => {
    const { fields } = planFields([5000], "mixed", 1.6);
    const { x, z } = slotPosition(fields, 12_345);
    expect(cellAtPoint(fields[0], x + 0.04, z - 0.04)).toEqual(
      cellAtPoint(fields[0], x, z),
    );
  });
});

describe("arrange and BallPhysics", () => {
  const patchBalls = Uint32Array.from([600, 300, 100]);
  const patches = patchesOfBalls(patchBalls);
  const content = {
    patchBalls,
    isBundle: new Uint8Array(3),
    parties: Uint8Array.from([0, 1, 1]),
  };
  const plan = planFields([600, 400], "mixed", 1.6);

  it("lets every ball land", () => {
    const { message } = arrange(plan, content, patches, null, "pour", 100);
    const filled = message.cells.filter((cell) => (cell & PATCH_MASK) > 0);
    expect(filled).toHaveLength(1000);
    expect(message.landed.at(-1)).toBeCloseTo(1);
  });

  it("brings kicked balls to rest above the ground and loses none", () => {
    const { slots } = arrange(plan, content, patches, null, "still", 0);
    const physics = new BallPhysics(plan, slots, 1000);
    const { covered } = plan;
    const x = (covered.minX + covered.maxX) / 2;
    physics.kick(x, 0, 1, 6);
    expect(physics.count).toBeGreaterThan(20);
    let frames = 0;
    while (!physics.isResting && frames < 900) {
      physics.step(1 / 60, null);
      frames++;
    }
    expect(physics.isResting).toBe(true);
    expect(physics.count + slots.filter(Boolean).length).toBe(1000);
    for (let i = 0; i < physics.count; i++) {
      expect(physics.position(i)[1]).toBeGreaterThan(BALL_RADIUS - 0.01);
    }
  });

  it("keeps balls that fly into the goal behind its line", () => {
    const { slots } = arrange(plan, content, patches, null, "still", 0);
    const physics = new BallPhysics(plan, slots, 1000);
    const { covered, fields } = plan;
    const goal = { x: fields[0].x, z: fields[0].z + FIELD.width / 2 };
    physics.kick((covered.minX + covered.maxX) / 2, goal.z, 1, 12, goal);
    for (let i = 0; i < 900 && !physics.isResting; i++) {
      physics.step(1 / 60, null);
    }
    const depths = Array.from({ length: physics.count }, (_, i) => {
      const [x] = physics.position(i);
      return goal.x - x;
    });
    expect(depths.some((depth) => depth > 0)).toBe(true);
    expect(Math.max(...depths)).toBeLessThan(GOAL_DEPTH + BALL_RADIUS);
  });
});

describe("ballOnRay", () => {
  const field = { x: 0, z: 0 };
  const eye = { x: 20, y: 3, z: 30 };
  const balls = Array.from({ length: 60 * 60 }, (_, i) => ({
    column: 60 + (i % 60),
    row: 60 + Math.floor(i / 60),
  }));

  /** Tests all balls, as slowly as possible. */
  const closestBall = (ray: { x: number; y: number; z: number }) => {
    let closest = null;
    for (const ball of balls) {
      const center = cellPosition(field, ball.column, ball.row);
      const dx = center.x - eye.x;
      const dy = BALL_RADIUS - eye.y;
      const dz = center.z - eye.z;
      const distance = dx * ray.x + dy * ray.y + dz * ray.z;
      const aside = Math.sqrt(dx * dx + dy * dy + dz * dz - distance ** 2);
      if (aside > BALL_RADIUS) continue;
      if (!closest || distance < closest.distance) {
        closest = { ...ball, distance };
      }
    }
    return closest;
  };

  it("finds the ball in front, also with a flat camera", () => {
    const isBall = (column: number, row: number) =>
      column >= 60 && column < 120 && row >= 60 && row < 120;
    let hits = 0;
    for (let i = 0; i < 400; i++) {
      // from just before the balls to the last of them, 7 to 30 degrees down
      const { x, z } = cellPosition(
        field,
        50 + ((i * 7) % 75),
        55 + ((i * 13) % 75),
      );
      const length = Math.hypot(x - eye.x, eye.y, z - eye.z);
      const ray = {
        x: (x - eye.x) / length,
        y: -eye.y / length,
        z: (z - eye.z) / length,
      };
      const expected = closestBall(ray);
      const found = ballOnRay(field, eye, ray, isBall);
      expect(found && [found.column, found.row]).toEqual(
        expected && [expected.column, expected.row],
      );
      if (found) hits++;
    }
    expect(hits).toBeGreaterThan(200);
  });
});
