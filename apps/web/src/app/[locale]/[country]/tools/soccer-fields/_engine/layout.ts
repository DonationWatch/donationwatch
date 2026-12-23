import { numbersSum } from "@donationwatch/core/utils/math";

import type { FieldView } from "./views";

import {
  BALL_RADIUS,
  BALLS_PER_FIELD,
  COLUMNS,
  FIELD,
  PITCH,
  ROW_PITCH,
  ROWS,
} from "../measure";

/** Free ground between two fields, in meters. */
export const FIELD_GAP = 12;
/** Grass around the outer lines. */
export const TURF_MARGIN = 5;
/** Free ground around the first ball of a row, so the balls lie centered. */
const INSET_X = (FIELD.length - (COLUMNS - 0.5) * PITCH) / 2;
const INSET_Z = (FIELD.width - (ROWS - 1) * ROW_PITCH) / 2;

export interface Point {
  x: number;
  z: number;
}

/** A box on the ground, in meters. */
export interface Ground {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/** The balls of one party on one field, or all balls of that field. */
interface Block {
  field: number;
  /** -1 with all parties mixed. */
  party: number;
  /** First cell and number of cells, counted line by line in the region. */
  start: number;
  count: number;
}

/**
 * The part of a field with balls, as `lines` lines of `depth` balls. The lines
 * follow each other along the field (`x`) or along the goal line (`z`).
 */
interface Region {
  axis: "x" | "z";
  /** In front of a goal, and not across the whole field. */
  isAtGoal: boolean;
  column: number;
  row: number;
  lines: number;
  depth: number;
}

/** The ground of a part with a name: its middle and its ends along the lines. */
export interface Anchor {
  part: number;
  x: number;
  z: number;
  from: Point;
  to: Point;
}

export interface FieldPlan {
  view: FieldView;
  /** The corner of each field. */
  fields: Point[];
  /** Fields side by side. */
  perRow: number;
  region: Region;
  blocks: Block[];
  balls: number;
  /** The ground with balls. */
  covered: Ground;
  /** What the camera shows. */
  shown: Ground;
  /**
   * The middle of each part with a name: the parties, or the two halves of the
   * money.
   */
  anchors: Anchor[];
  /** Somebody stands here, to show how big the balls are. */
  person: Point;
  /** The line that cuts the money in two halves, on a single field. */
  half: { line: number; from: Point; to: Point } | null;
}

/** Balls near the goal cover a shape like the penalty area. */
const GOAL_RATIO = FIELD.penaltyWidth / FIELD.penaltyDepth;
/** From this depth on, the balls lie across the whole field. */
const MAX_GOAL_DEPTH = 40;
/** How flat the ground looks to the camera. */
const FORESHORTENING = 0.72;

const arrangeFields = (count: number, aspect: number) => {
  const size = (perRow: number) => ({
    width: perRow * (FIELD.length + FIELD_GAP) - FIELD_GAP,
    depth: Math.ceil(count / perRow) * (FIELD.width + FIELD_GAP) - FIELD_GAP,
  });
  const extent = (perRow: number) => {
    const { width, depth } = size(perRow);
    return Math.max(width / aspect, depth * FORESHORTENING);
  };
  let perRow = 1;
  for (let next = 2; next <= count; next++) {
    if (extent(next) < extent(perRow) - 0.01) perRow = next;
  }
  const { width, depth } = size(perRow);
  const fields = Array.from({ length: count }, (_, i): Point => ({
    x: (i % perRow) * (FIELD.length + FIELD_GAP) - width / 2,
    z: Math.floor(i / perRow) * (FIELD.width + FIELD_GAP) - depth / 2,
  }));
  return { fields, perRow };
};

const FULL_REGION: Region = {
  axis: "x",
  isAtGoal: false,
  column: 0,
  row: 0,
  lines: COLUMNS,
  depth: ROWS,
};

/** The region and the empty lines between two parties. */
const planRegion = (
  counts: readonly number[],
  fieldCount: number,
  view: FieldView,
) => {
  const borders = Math.max(0, counts.length - 1);
  // every party starts on a line of its own
  const linesFor = (depth: number) =>
    numbersSum(counts.map((count) => Math.ceil(count / depth)));
  const gapFor = (lines: number) =>
    borders === 0 ? 0 : Math.min(5, Math.max(1, Math.round(lines * 0.012)));
  const full = () => {
    const lines = linesFor(ROWS);
    const free = fieldCount * COLUMNS - lines;
    const gap =
      borders === 0 || free < 0
        ? 0
        : Math.min(
            gapFor(Math.min(lines, COLUMNS)),
            Math.floor(free / borders),
          );
    return { region: FULL_REGION, gap, isAligned: free >= 0 };
  };
  if (fieldCount > 1) return full();

  const balls = numbersSum(counts);
  if (balls === 0) return full();
  const area = balls * PITCH * ROW_PITCH;
  const width = Math.min(FIELD.width, Math.sqrt(area * GOAL_RATIO));
  const across = Math.min(ROWS, Math.max(4, Math.round(width / ROW_PITCH)));
  let depth = Math.max(1, Math.ceil(balls / across));
  if (depth * PITCH > MAX_GOAL_DEPTH) return full();
  if (view === "mixed") {
    const row = Math.floor((ROWS - across) / 2);
    const region: Region = {
      axis: "x",
      isAtGoal: true,
      column: 0,
      row,
      lines: depth,
      depth: across,
    };
    return { region, gap: 0, isAligned: true };
  }
  const gap = gapFor(linesFor(depth));
  while (linesFor(depth) + gap * borders > ROWS) depth++;
  const lines = linesFor(depth) + gap * borders;
  const row = Math.floor((ROWS - lines) / 2);
  const region: Region = {
    axis: "z",
    isAtGoal: true,
    column: 0,
    row,
    lines,
    depth,
  };
  return { region, gap, isAligned: true };
};

/** The row and column of a place in the region. */
const cellAt = (
  { axis, column, row, lines }: Region,
  line: number,
  place: number,
): [column: number, row: number] =>
  axis === "x"
    ? [column + line, row + place]
    : [column + place, row + lines - 1 - line];

/** Where a ball lies on the ground. */
export const cellPosition = (
  field: Point,
  column: number,
  row: number,
): Point => ({
  x: field.x + INSET_X + (column + Math.abs(row % 2) * 0.5) * PITCH,
  z: field.z + INSET_Z + row * ROW_PITCH,
});

export const slotPosition = (fields: readonly Point[], slot: number): Point => {
  const cell = slot % BALLS_PER_FIELD;
  const field = fields[(slot - cell) / BALLS_PER_FIELD];
  return cellPosition(field, cell % COLUMNS, Math.floor(cell / COLUMNS));
};

const include = (ground: Ground, { x, z }: Point): void => {
  ground.minX = Math.min(ground.minX, x - BALL_RADIUS);
  ground.maxX = Math.max(ground.maxX, x + BALL_RADIUS);
  ground.minZ = Math.min(ground.minZ, z - BALL_RADIUS);
  ground.maxZ = Math.max(ground.maxZ, z + BALL_RADIUS);
};

const emptyGround = (): Ground => ({
  minX: Infinity,
  maxX: -Infinity,
  minZ: Infinity,
  maxZ: -Infinity,
});

/** What the camera shows, so that the lines of the field give the scale. */
const shownGround = (
  fields: readonly Point[],
  region: Region,
  covered: Ground,
  /** Free ground beside the balls for the names of the halves. */
  hasSideNames: boolean,
): Ground => {
  const [{ x, z }] = fields;
  if (!region.isAtGoal) {
    const last = fields[fields.length - 1];
    const maxX = Math.max(...fields.map((field) => field.x)) + FIELD.length;
    return {
      minX: x - TURF_MARGIN,
      maxX: maxX + TURF_MARGIN,
      minZ: z - TURF_MARGIN,
      maxZ: last.z + FIELD.width + TURF_MARGIN,
    };
  }
  const middle = z + FIELD.width / 2;
  const ballWidth = (covered.maxZ - covered.minZ) / 2;
  const halfWidth = Math.max(
    FIELD.goalWidth / 2 + 1,
    ballWidth + Math.max(2, ballWidth * (hasSideNames ? 0.27 : 0.1)),
  );
  return {
    minX: x - 0.5,
    maxX: x + Math.max(3.4, (covered.maxX - x) * 1.05 + 0.6),
    minZ: middle - halfWidth,
    maxZ: middle + halfWidth,
  };
};

/** Plans how many fields there are and which party covers which part. */
export const planFields = (
  partyBalls: readonly number[],
  view: FieldView,
  aspect: number,
): FieldPlan => {
  let balls = 0;
  for (const count of partyBalls) balls += count;
  const fieldCount = Math.max(1, Math.ceil(balls / BALLS_PER_FIELD));
  const { fields, perRow } = arrangeFields(fieldCount, aspect);
  const groups =
    view === "parties"
      ? partyBalls.map((count, party) => ({ party, count }))
      : [{ party: -1, count: balls }];
  const { region, gap, isAligned } = planRegion(
    groups.map(({ count }) => count),
    fieldCount,
    view,
  );

  const blocks: Block[] = [];
  const cells = region.lines * region.depth;
  let next = 0;
  for (const { party, count } of groups) {
    let left = count;
    while (left > 0) {
      const start = next % cells;
      const placed = Math.min(left, cells - start);
      const field = Math.floor(next / cells);
      blocks.push({ field, party, start, count: placed });
      left -= placed;
      next += placed;
    }
    if (isAligned) next = Math.ceil(next / region.depth) * region.depth;
    next += gap * region.depth;
  }

  const covered = emptyGround();
  const places = new Map<
    number,
    (Omit<Anchor, "part"> & { count: number })[]
  >();
  for (const { field, party, start, count } of blocks) {
    const first = Math.floor(start / region.depth);
    const last = Math.floor((start + count - 1) / region.depth);
    const from = cellPosition(fields[field], ...cellAt(region, first, 0));
    const to = cellPosition(
      fields[field],
      ...cellAt(region, last, region.depth - 1),
    );
    include(covered, from);
    include(covered, to);
    const middle = { x: (from.x + to.x) / 2, z: (from.z + to.z) / 2 };
    const place = { ...middle, from, to, count };
    places.set(party, [...(places.get(party) ?? []), place]);
  }
  if (balls === 0) {
    const [{ x, z }] = fields;
    include(covered, { x: x + FIELD.length / 2, z: z + FIELD.width / 2 });
  }
  // a party on many fields has its name on the full one in their middle
  const anchors = [...places].map(([part, list]) => {
    const most = Math.max(...list.map(({ count }) => count));
    const fullest = list.filter(({ count }) => count === most);
    const { x, z, from, to } = fullest[Math.floor(fullest.length / 2)];
    return { part, x, z, from, to };
  });
  const half = view === "mixed" ? planHalf(fields, region, balls) : null;
  const middleZ = (covered.minZ + covered.maxZ) / 2;
  const halves = half
    ? [covered.minX, covered.maxX].map((x, part) => ({
        part,
        x: (x + half.from.x) / 2,
        z: middleZ,
        from: { x, z: covered.minZ },
        to: { x: half.from.x, z: covered.maxZ },
      }))
    : [];
  return {
    view,
    fields,
    perRow,
    region,
    blocks,
    balls,
    covered,
    shown: shownGround(fields, region, covered, view === "mixed" && aspect > 1),
    anchors: view === "parties" ? anchors : halves,
    person: placePerson(fields, perRow, region, covered),
    half,
  };
};

/** Next to the balls, on the free ground close to the camera. */
const placePerson = (
  fields: readonly Point[],
  perRow: number,
  { isAtGoal }: Region,
  covered: Ground,
): Point => {
  if (isAtGoal) return { x: covered.maxX - 0.4, z: covered.maxZ + 1.3 };
  const front = fields[Math.floor((fields.length - 1) / perRow) * perRow];
  return { x: front.x + FIELD.length * 0.5, z: front.z + FIELD.width + 1.7 };
};

/** Where one half of the money ends, when a reader can see it. */
const planHalf = (
  fields: readonly Point[],
  region: Region,
  balls: number,
): FieldPlan["half"] => {
  const line = Math.round(balls / 2 / region.depth);
  if (fields.length > 1 || line < 2) return null;
  const [field] = fields;
  const x = cellPosition(field, region.column + line, 0).x - PITCH / 4;
  const [first, last] = [0, region.depth - 1].map(
    (place) => cellPosition(field, 0, region.row + place).z,
  );
  return {
    line,
    from: { x, z: first - BALL_RADIUS },
    to: { x, z: last + BALL_RADIUS },
  };
};

/** The same random numbers for the same donations. */
export const createRandom = (seed: number) => {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/**
 * Biggest first, and the bundles of small donations last. Equal ones have no
 * order, so the parties stay mixed.
 */
const sortBySize = (
  patchBalls: Uint32Array,
  isBundle: Uint8Array,
): Uint32Array => {
  const random = createRandom(patchBalls.length);
  const tie = Float32Array.from(patchBalls, random);
  return Uint32Array.from(patchBalls, (_, i) => i).sort(
    (a, b) =>
      isBundle[a] - isBundle[b] ||
      patchBalls[b] - patchBalls[a] ||
      tie[a] - tie[b],
  );
};

/** The number of values that are not greater than `value`. */
const countUntil = (sorted: Uint32Array, value: number): number => {
  let low = 0;
  let high = sorted.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (sorted[middle] <= value) low = middle + 1;
    else high = middle;
  }
  return low;
};

/**
 * Gives every ball its slot. The balls count through all patches in order, and
 * a slot is the number of a cell through all fields.
 *
 * The patches lie as tiles in strips, biggest first. A strip is as thick as
 * makes its tiles about square. All donations together stack their strips from
 * one goal to the other; a party stacks them from its name on.
 */
export const fillFields = (
  { blocks, region, balls, view, half }: FieldPlan,
  patchBalls: Uint32Array,
  isBundle: Uint8Array = new Uint8Array(patchBalls.length),
): Uint32Array<ArrayBuffer> => {
  const patchCount = patchBalls.length;
  const firstBall = new Uint32Array(patchCount + 1);
  for (let i = 0; i < patchCount; i++) {
    firstBall[i + 1] = firstBall[i] + patchBalls[i];
  }
  const slots = new Uint32Array(balls);
  const stacksLines = view === "mixed";
  // the patches of a party are sorted already
  const order = stacksLines
    ? sortBySize(patchBalls, isBundle)
    : Uint32Array.from(patchBalls, (_, i) => i);
  /** Balls in the first tiles, up to and with each one. */
  const ends = new Uint32Array(patchCount);
  let sum = 0;
  order.forEach((patch, i) => {
    sum += patchBalls[patch];
    ends[i] = sum;
  });

  // balls that small donations share are no tiles, so they lie mixed
  const mixed: number[] = [];
  if (stacksLines) {
    for (const patch of order) {
      if (isBundle[patch] === 0) continue;
      for (let i = 0; i < patchBalls[patch]; i++) {
        mixed.push(firstBall[patch] + i);
      }
    }
    const random = createRandom(balls);
    for (let i = mixed.length - 1; i > 0; i--) {
      const other = Math.floor(random() * (i + 1));
      [mixed[i], mixed[other]] = [mixed[other], mixed[i]];
    }
  }
  const firstMixed = balls - mixed.length;

  let placed = 0;
  let tile = 0;
  const nextBall = () => {
    if (placed >= firstMixed) return mixed[placed++ - firstMixed];
    while (placed >= ends[tile]) tile++;
    const before = ends[tile] - patchBalls[order[tile]];
    return firstBall[order[tile]] + placed++ - before;
  };
  const isAcrossRows = stacksLines === (region.axis === "x");
  const ratio = isAcrossRows ? ROW_PITCH / PITCH : PITCH / ROW_PITCH;
  const thicknessAt = (length: number, end: number) => {
    const first = countUntil(ends, placed);
    let thickness = Math.sqrt(patchBalls[order[first]] * ratio);
    for (let round = 0; round < 6; round++) {
      const reach = Math.min(end, placed + Math.ceil(thickness * length));
      const last = Math.min(patchCount - 1, countUntil(ends, reach - 1));
      const before = first === 0 ? 0 : ends[first - 1];
      const mean = (ends[last] - before) / (last - first + 1);
      thickness = (thickness + Math.sqrt(mean * ratio)) / 2;
    }
    return Math.max(1, Math.round(thickness));
  };

  for (const { field, start, count } of blocks) {
    const firstLine = Math.floor(start / region.depth);
    const lines = Math.floor((start + count - 1) / region.depth) + 1;
    const end = placed + count;
    const length = stacksLines ? region.depth : lines - firstLine;
    const height = stacksLines ? lines - firstLine : region.depth;
    let base = 0;
    let isBack = false;
    while (base < height) {
      const border = half && base < half.line ? half.line : height;
      const thickness = Math.min(border - base, thicknessAt(length, end));
      for (let i = 0; i < length; i++) {
        const along = isBack ? length - 1 - i : i;
        for (let j = 0; j < thickness; j++) {
          // there and back, so that a tile never falls apart
          const up = base + (i % 2 === 0 ? j : thickness - 1 - j);
          const line = firstLine + (stacksLines ? up : along);
          const place = stacksLines ? along : up;
          const index = line * region.depth + place;
          if (index < start || index >= start + count) continue;
          const [column, row] = cellAt(region, line, place);
          slots[nextBall()] = field * BALLS_PER_FIELD + row * COLUMNS + column;
        }
      }
      base += thickness;
      isBack = !isBack;
    }
  }
  return slots;
};

/** The nearest row and column on a field, also next to the field. */
export const cellAtPoint = (
  field: Point,
  x: number,
  z: number,
): [column: number, row: number] => {
  const line = (z - field.z - INSET_Z) / ROW_PITCH;
  const place = (x - field.x - INSET_X) / PITCH;
  let best: [number, number] = [0, 0];
  let nearest = Infinity;
  for (const row of [Math.floor(line), Math.floor(line) + 1]) {
    const shift = Math.abs(row % 2) * 0.5;
    const column = Math.round(place - shift);
    const dx = (place - shift - column) * PITCH;
    const dz = (line - row) * ROW_PITCH;
    const distance = dx * dx + dz * dz;
    if (distance >= nearest) continue;
    nearest = distance;
    best = [column, row];
  }
  return best;
};

/** The field at a place, or -1 beyond all fields and the space around them. */
export const fieldAtPoint = (
  fields: readonly Point[],
  perRow: number,
  x: number,
  z: number,
): number => {
  const [first] = fields;
  const half = FIELD_GAP / 2;
  const column = Math.floor((x - first.x + half) / (FIELD.length + FIELD_GAP));
  const row = Math.floor((z - first.z + half) / (FIELD.width + FIELD_GAP));
  if (column < 0 || column >= perRow || row < 0) return -1;
  const index = row * perRow + column;
  return index < fields.length ? index : -1;
};
