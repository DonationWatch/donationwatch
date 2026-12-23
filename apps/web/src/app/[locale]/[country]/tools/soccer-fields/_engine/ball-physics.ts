import type { Foot } from "./messages";

import {
  BALL_RADIUS,
  BALLS_PER_FIELD,
  COLUMNS,
  FIELD,
  GOAL_DEPTH,
  GOAL_HEIGHT,
  PITCH,
  ROWS,
} from "../measure";
import {
  cellAtPoint,
  FIELD_GAP,
  type FieldPlan,
  fieldAtPoint,
  slotPosition,
} from "./layout";
import { POSE_SIZE } from "./messages";

const GRAVITY = 9.81;
const STEP = 1 / 120;
const BOUNCE = 0.42;
/** Below this speed (m/s) balls do not bounce. */
const BOUNCE_SPEED = 0.7;
/** A resting ball only moves when it is hit faster than this. */
const WAKE_SPEED = 1.1;
/** Balls slow down on grass, in m/s². */
const ROLLING = 4.5;
const AIR = 0.35;
/** A ball that stays this close to a place for this long goes to sleep. */
const REST_DISTANCE = 0.03;
const REST_SECONDS = 0.3;
/** Then slow balls sleep in any case, and a little later all of them. */
const TIRED_SECONDS = 5;
const EXHAUSTED_SECONDS = 9;
const MAX_FOOT_SPEED = 40;
/** Balls stop this far from the fields. */
const EDGE = 45;
const HASH_SIZE = 1 << 16;
const DIAMETER = BALL_RADIUS * 2;

/** The rotation of the ball in a slot. The shader computes the same. */
export const slotTurn = (
  slot: number,
): [x: number, y: number, z: number, w: number] => {
  const random = (salt: number) => {
    let h = Math.imul(slot ^ salt, 0x9e3779b1);
    h = Math.imul(h ^ (h >>> 15), 0x85ebca77);
    h ^= h >>> 13;
    return (h >>> 8) / 16777216;
  };
  const a = random(0x1f123bb5);
  const b = random(0x5f356495) * 2 * Math.PI;
  const c = random(0x32c2adb3) * 2 * Math.PI;
  const low = Math.sqrt(1 - a);
  const high = Math.sqrt(a);
  return [
    low * Math.sin(b),
    low * Math.cos(b),
    high * Math.sin(c),
    high * Math.cos(c),
  ];
};

/**
 * Moves the balls that left their slot. A ball in a slot costs nothing: it
 * is only looked up when a loose ball comes close.
 */
export class BallPhysics {
  count = 0;
  /** Slots that lost their ball since the last read. */
  emptied: number[] = [];

  private readonly px: Float32Array;
  private readonly py: Float32Array;
  private readonly pz: Float32Array;
  private readonly vx: Float32Array;
  private readonly vy: Float32Array;
  private readonly vz: Float32Array;
  private readonly turns: Float32Array;
  /** Rotation speed. */
  private readonly wx: Float32Array;
  private readonly wz: Float32Array;
  /** Where the ball was when its rest time started. */
  private readonly rest: Float32Array;
  private readonly restTime: Float32Array;
  private readonly awakeTime: Float32Array;
  private readonly asleep: Uint8Array;
  private readonly touches: Uint8Array;
  readonly balls: Uint32Array;

  private readonly heads = new Int32Array(HASH_SIZE);
  private readonly next: Int32Array;
  private awake = 0;
  private foot: { x: number; z: number } | null = null;
  private seed = 1;

  constructor(
    private readonly plan: FieldPlan,
    /** The ball plus one in each slot, 0 for an empty slot. */
    private readonly slots: Uint32Array,
    private readonly maxLoose: number,
  ) {
    const numbers = () => new Float32Array(maxLoose);
    this.px = numbers();
    this.py = numbers();
    this.pz = numbers();
    this.vx = numbers();
    this.vy = numbers();
    this.vz = numbers();
    this.wx = numbers();
    this.wz = numbers();
    this.restTime = numbers();
    this.awakeTime = numbers();
    this.turns = new Float32Array(maxLoose * 4);
    this.rest = new Float32Array(maxLoose * 3);
    this.asleep = new Uint8Array(maxLoose);
    this.touches = new Uint8Array(maxLoose);
    this.balls = new Uint32Array(maxLoose);
    this.next = new Int32Array(maxLoose);
  }

  get isResting(): boolean {
    return this.awake === 0;
  }

  position(i: number): [x: number, y: number, z: number] {
    return [this.px[i], this.py[i], this.pz[i]];
  }

  writePoses(poses: Float32Array, patchOf: (ball: number) => number): void {
    for (let i = 0, at = 0; i < this.count; i++, at += POSE_SIZE) {
      poses[at] = this.px[i];
      poses[at + 1] = this.py[i];
      poses[at + 2] = this.pz[i];
      poses[at + 3] = this.turns[i * 4];
      poses[at + 4] = this.turns[i * 4 + 1];
      poses[at + 5] = this.turns[i * 4 + 2];
      poses[at + 6] = this.turns[i * 4 + 3];
      poses[at + 7] = patchOf(this.balls[i]);
    }
  }

  step(seconds: number, foot: Foot | null): void {
    const steps = Math.min(4, Math.max(1, Math.round(seconds / STEP)));
    if (!foot) this.foot = null;
    for (let i = 0; i < steps; i++) {
      this.fillHash();
      if (foot) this.moveFoot(foot);
      if (this.awake > 0) this.moveBalls();
    }
  }

  /** Shoots the balls around a place into the air, and towards a goal. */
  kick(
    x: number,
    z: number,
    radius: number,
    speed: number,
    goal?: { x: number; z: number },
  ): void {
    this.fillHash();
    const wanted = (Math.PI * radius ** 2) / (PITCH * PITCH * 0.866);
    // with too many balls, some of them stay on the ground
    const share = Math.min(1, ((this.maxLoose - this.count) * 0.6) / wanted);
    const [toX, toZ] = goal ? [goal.x - x, goal.z - z] : [0, 0];
    const way = Math.hypot(toX, toZ) || 1;
    // the balls are in the air for this long, and reach the goal if they can
    const airTime = (speed * 1.3) / GRAVITY;
    const ahead = goal ? Math.min(14, (way / airTime) * 1.25) : 0;
    const turn = this.random() * 6.283;
    /** No shoe leaves a round hole. */
    const reachAt = (angle: number) =>
      radius *
      (0.8 +
        0.13 * Math.sin(angle * 3 + turn) +
        0.07 * Math.sin(angle * 7 + turn * 3));
    const launch = (i: number, dx: number, dz: number) => {
      const distance = Math.hypot(dx, dz) || 1;
      const reach = reachAt(Math.atan2(dz, dx));
      if (distance > reach * (0.86 + 0.14 * this.random())) return;
      const power = 1 - (distance / reach) ** 2 * 0.7;
      const out = speed * (0.08 + 0.16 * this.random());
      const on = ahead * power * (0.55 + 0.6 * this.random());
      this.push(
        i,
        (dx / distance) * out + (toX / way) * on,
        speed * power * (0.5 + 0.5 * this.random()),
        (dz / distance) * out + (toZ / way) * on,
      );
    };
    for (let i = 0, count = this.count; i < count; i++) {
      const dx = this.px[i] - x;
      const dz = this.pz[i] - z;
      if (dx * dx + dz * dz < radius * radius) launch(i, dx, dz);
    }
    this.eachSlotNear(x, z, radius, (slot, dx, dz) => {
      if (this.random() > share) return;
      const isHit = Math.hypot(dx, dz) < reachAt(Math.atan2(dz, dx));
      const i = isHit ? this.loosen(slot) : -1;
      if (i >= 0) launch(i, dx, dz);
    });
  }

  private random(): number {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) | 0;
    return (this.seed >>> 8) / 16777216;
  }

  /** Calls `visit` for each ball that still lies in its slot near a place. */
  private eachSlotNear(
    x: number,
    z: number,
    radius: number,
    visit: (slot: number, dx: number, dz: number) => void,
  ): void {
    const { fields, perRow } = this.plan;
    const field = fieldAtPoint(fields, perRow, x, z);
    if (field < 0) return;
    const reach = Math.ceil(radius / (PITCH * 0.86)) + 1;
    const [column, row] = cellAtPoint(fields[field], x, z);
    for (let r = row - reach; r <= row + reach; r++) {
      if (r < 0 || r >= ROWS) continue;
      for (let c = column - reach; c <= column + reach; c++) {
        if (c < 0 || c >= COLUMNS) continue;
        const slot = field * BALLS_PER_FIELD + r * COLUMNS + c;
        if (this.slots[slot] === 0) continue;
        const place = slotPosition(fields, slot);
        const dx = place.x - x;
        const dz = place.z - z;
        if (dx * dx + dz * dz < radius * radius) visit(slot, dx, dz);
      }
    }
  }

  /** Takes a ball out of its slot. Returns -1 when too many are loose. */
  private loosen(slot: number): number {
    if (this.count >= this.maxLoose) return -1;
    const i = this.count++;
    const { x, z } = slotPosition(this.plan.fields, slot);
    this.balls[i] = this.slots[slot] - 1;
    this.slots[slot] = 0;
    this.emptied.push(slot);
    this.px[i] = x;
    this.py[i] = BALL_RADIUS;
    this.pz[i] = z;
    this.vx[i] = 0;
    this.vy[i] = 0;
    this.vz[i] = 0;
    this.wx[i] = 0;
    this.wz[i] = 0;
    this.turns.set(slotTurn(slot), i * 4);
    this.asleep[i] = 1;
    this.insert(i);
    this.wake(i);
    return i;
  }

  private wake(i: number): void {
    if (this.asleep[i] === 0) return;
    this.asleep[i] = 0;
    this.awake++;
    this.restTime[i] = 0;
    this.awakeTime[i] = 0;
    this.rest[i * 3] = this.px[i];
    this.rest[i * 3 + 1] = this.py[i];
    this.rest[i * 3 + 2] = this.pz[i];
    // what lies on this ball falls when it leaves
    this.eachLooseNear(this.px[i], this.pz[i], (j) => {
      if (this.asleep[j] === 0) return;
      const dy = this.py[j] - this.py[i];
      if (dy < BALL_RADIUS * 0.6 || dy > DIAMETER * 1.1) return;
      const flat = Math.hypot(this.px[j] - this.px[i], this.pz[j] - this.pz[i]);
      if (flat < DIAMETER) this.wake(j);
    });
  }

  private sleep(i: number): void {
    this.asleep[i] = 1;
    this.awake--;
    this.vx[i] = 0;
    this.vy[i] = 0;
    this.vz[i] = 0;
  }

  private push(i: number, vx: number, vy: number, vz: number): void {
    this.wake(i);
    this.awakeTime[i] = 0;
    this.vx[i] = vx;
    this.vy[i] = vy;
    this.vz[i] = vz;
    this.wx[i] = vz / BALL_RADIUS;
    this.wz[i] = -vx / BALL_RADIUS;
  }

  // ---- neighbors ----

  private hash(x: number, z: number): number {
    const cx = Math.floor(x / DIAMETER);
    const cz = Math.floor(z / DIAMETER);
    return (
      (Math.imul(cx, 73856093) ^ Math.imul(cz, 19349663)) & (HASH_SIZE - 1)
    );
  }

  private insert(i: number): void {
    const cell = this.hash(this.px[i], this.pz[i]);
    this.next[i] = this.heads[cell];
    this.heads[cell] = i;
  }

  private fillHash(): void {
    this.heads.fill(-1);
    for (let i = 0; i < this.count; i++) this.insert(i);
  }

  private eachLooseNear(
    x: number,
    z: number,
    visit: (i: number) => void,
  ): void {
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        let j = this.heads[this.hash(x + dx * DIAMETER, z + dz * DIAMETER)];
        while (j >= 0) {
          const following = this.next[j];
          visit(j);
          j = following;
        }
      }
    }
  }

  // ---- movement ----

  private moveFoot({ x, z, radius }: Foot): void {
    this.foot ??= { x, z };
    const { foot } = this;
    const fastest = Math.min(MAX_FOOT_SPEED, 5 + radius * 25);
    let dx = x - foot.x;
    let dz = z - foot.z;
    const distance = Math.hypot(dx, dz);
    if (distance < 1e-4) return;
    const speed = Math.min(fastest, distance / STEP);
    dx /= distance;
    dz /= distance;
    foot.x += dx * speed * STEP;
    foot.z += dz * speed * STEP;

    // a wide foot is a view from far away, where balls may fly further
    const power = Math.min(speed, 2.5 + radius * 3.2);
    const hit = (i: number, sideX: number, sideZ: number) => {
      const side = Math.hypot(sideX, sideZ) || 1;
      const out = power * 0.45;
      const forward = power * (0.4 + 0.4 * this.random());
      this.push(
        i,
        dx * forward + (sideX / side) * out,
        power * (0.2 + 0.5 * this.random()),
        dz * forward + (sideZ / side) * out,
      );
    };
    this.eachSlotNear(foot.x, foot.z, radius, (slot, sideX, sideZ) => {
      const i = this.loosen(slot);
      if (i >= 0) hit(i, sideX, sideZ);
    });
    for (let i = 0; i < this.count; i++) {
      const sideX = this.px[i] - foot.x;
      const sideZ = this.pz[i] - foot.z;
      if (sideX * sideX + sideZ * sideZ > radius * radius) continue;
      if (this.py[i] > radius + DIAMETER) continue;
      // balls that already run in front of the foot keep their speed
      if (this.vx[i] * dx + this.vz[i] * dz < power * 0.3) hit(i, sideX, sideZ);
    }
  }

  private moveBalls(): void {
    const { px, py, pz, vx, vy, vz } = this;
    const air = 1 - AIR * STEP;
    const count = this.count;
    for (let i = 0; i < count; i++) {
      if (this.asleep[i] === 1) continue;
      vy[i] -= GRAVITY * STEP;
      vx[i] *= air;
      vy[i] *= air;
      vz[i] *= air;
      px[i] += vx[i] * STEP;
      py[i] += vy[i] * STEP;
      pz[i] += vz[i] * STEP;
      this.touches[i] = 0;
      this.meetNet(i);
    }
    for (let i = 0; i < count; i++) {
      if (this.asleep[i] === 1) continue;
      this.meetLoose(i);
      if (py[i] < BALL_RADIUS + DIAMETER) this.meetSlots(i);
      this.meetGround(i);
      this.turn(i);
      this.tire(i);
    }
  }

  /** The net stops balls that fly into a goal. Posts stop nothing. */
  private meetNet(i: number): void {
    const { px, py, pz, vx, vy, vz } = this;
    const { fields, perRow } = this.plan;
    const [first] = fields;
    const stride = FIELD.length + FIELD_GAP;
    const column = Math.round((px[i] - first.x - FIELD.length / 2) / stride);
    const along = px[i] - first.x - column * stride;
    // most balls are on the field and not behind a goal line
    if (along > 0 && along < FIELD.length) return;
    const isFar = along > 0;
    const depth = isFar ? along - FIELD.length : -along;
    if (depth > GOAL_DEPTH + 0.5 || py[i] > GOAL_HEIGHT) return;
    const field = fieldAtPoint(fields, perRow, px[i], pz[i]);
    if (field < 0) return;
    const { z } = fields[field];
    const beside = pz[i] - z - FIELD.width / 2;
    if (Math.abs(beside) > FIELD.goalWidth / 2) return;
    const room = GOAL_DEPTH * (1 - py[i] / GOAL_HEIGHT) - BALL_RADIUS;
    const out = isFar ? 1 : -1;
    // only from the inside: a ball that comes from behind goes on
    if (depth > room && vx[i] * out > 0 && depth - room < 0.45) {
      px[i] -= (depth - Math.max(0, room)) * out;
      vx[i] *= -0.08;
      vy[i] *= 0.4;
      vz[i] *= 0.4;
    }
  }

  private meetLoose(i: number): void {
    const { px, py, pz, vx, vy, vz } = this;
    this.eachLooseNear(px[i], pz[i], (j) => {
      if (j === i) return;
      const isAsleep = this.asleep[j] === 1;
      // two moving balls meet once
      if (!isAsleep && j < i) return;
      const dx = px[i] - px[j];
      const dy = py[i] - py[j];
      const dz = pz[i] - pz[j];
      const square = dx * dx + dy * dy + dz * dz;
      if (square >= DIAMETER * DIAMETER || square < 1e-9) return;
      const distance = Math.sqrt(square);
      const nx = dx / distance;
      const ny = dy / distance;
      const nz = dz / distance;
      const depth = DIAMETER - distance;
      const speed =
        (vx[i] - vx[j]) * nx + (vy[i] - vy[j]) * ny + (vz[i] - vz[j]) * nz;
      this.touches[i] = 1;
      if (isAsleep && -speed < WAKE_SPEED) {
        this.bounceOff(i, nx, ny, nz, depth, speed);
        return;
      }
      this.wake(j);
      this.touches[j] = 1;
      const shift = depth * 0.4;
      px[i] += nx * shift;
      py[i] += ny * shift;
      pz[i] += nz * shift;
      px[j] -= nx * shift;
      py[j] -= ny * shift;
      pz[j] -= nz * shift;
      if (speed >= 0) return;
      const impulse = (-speed * (1 + (-speed > BOUNCE_SPEED ? BOUNCE : 0))) / 2;
      vx[i] += nx * impulse;
      vy[i] += ny * impulse;
      vz[i] += nz * impulse;
      vx[j] -= nx * impulse;
      vy[j] -= ny * impulse;
      vz[j] -= nz * impulse;
    });
  }

  /** Against a ball that does not move. */
  private bounceOff(
    i: number,
    nx: number,
    ny: number,
    nz: number,
    depth: number,
    speed: number,
  ): void {
    const shift = depth * 0.8;
    this.px[i] += nx * shift;
    this.py[i] += ny * shift;
    this.pz[i] += nz * shift;
    if (speed >= 0) return;
    const impulse = -speed * (1 + (-speed > BOUNCE_SPEED ? BOUNCE : 0));
    this.vx[i] += nx * impulse;
    this.vy[i] += ny * impulse;
    this.vz[i] += nz * impulse;
    // a little friction, so balls come to rest between other balls
    const grip = 1 - 3 * STEP;
    this.vx[i] *= grip;
    this.vz[i] *= grip;
  }

  private meetSlots(i: number): void {
    const { px, py, pz, vx, vy, vz } = this;
    const { fields, perRow } = this.plan;
    const field = fieldAtPoint(fields, perRow, px[i], pz[i]);
    if (field < 0) return;
    const [column, row] = cellAtPoint(fields[field], px[i], pz[i]);
    for (let r = row - 1; r <= row + 1; r++) {
      if (r < 0 || r >= ROWS) continue;
      for (let c = column - 1; c <= column + 1; c++) {
        if (c < 0 || c >= COLUMNS) continue;
        const slot = field * BALLS_PER_FIELD + r * COLUMNS + c;
        if (this.slots[slot] === 0) continue;
        const place = slotPosition(fields, slot);
        const dx = px[i] - place.x;
        const dy = py[i] - BALL_RADIUS;
        const dz = pz[i] - place.z;
        const square = dx * dx + dy * dy + dz * dz;
        if (square >= DIAMETER * DIAMETER || square < 1e-9) continue;
        const distance = Math.sqrt(square);
        const nx = dx / distance;
        const ny = dy / distance;
        const nz = dz / distance;
        const speed = vx[i] * nx + vy[i] * ny + vz[i] * nz;
        this.touches[i] = 1;
        // only a hit from the side moves a ball, from above it cannot leave
        if (-speed > WAKE_SPEED && ny < 0.75) {
          const j = this.loosen(slot);
          if (j >= 0) {
            const impulse = (-speed * (1 + BOUNCE)) / 2;
            vx[j] = -nx * impulse;
            // the balls around it only leave room upwards
            vy[j] = impulse * (0.2 + 0.5 * this.random());
            vz[j] = -nz * impulse;
            vx[i] += nx * impulse;
            vy[i] += ny * impulse;
            vz[i] += nz * impulse;
            continue;
          }
        }
        this.bounceOff(i, nx, ny, nz, DIAMETER - distance, speed);
      }
    }
  }

  private meetGround(i: number): void {
    const { px, py, pz, vx, vy, vz } = this;
    const { fields } = this.plan;
    const last = fields[fields.length - 1];
    const maxX = -fields[0].x + EDGE;
    const maxZ = Math.max(-fields[0].z, last.z + 68) + EDGE;
    if (Math.abs(px[i]) > maxX) {
      px[i] = Math.sign(px[i]) * maxX;
      vx[i] = 0;
    }
    if (Math.abs(pz[i]) > maxZ) {
      pz[i] = Math.sign(pz[i]) * maxZ;
      vz[i] = 0;
    }
    if (py[i] > BALL_RADIUS + 0.002) return;
    py[i] = BALL_RADIUS;
    if (vy[i] < 0) vy[i] = -vy[i] > BOUNCE_SPEED ? -vy[i] * BOUNCE : 0;
    this.touches[i] = 1;
    const speed = Math.hypot(vx[i], vz[i]);
    const slower = Math.max(0, speed - ROLLING * STEP);
    const factor = speed > 0 ? slower / speed : 0;
    vx[i] *= factor;
    vz[i] *= factor;
    this.wx[i] = vz[i] / BALL_RADIUS;
    this.wz[i] = -vx[i] / BALL_RADIUS;
  }

  private turn(i: number): void {
    const { turns, wx, wz } = this;
    const at = i * 4;
    const hx = wx[i] * STEP * 0.5;
    const hz = wz[i] * STEP * 0.5;
    const x = turns[at];
    const y = turns[at + 1];
    const z = turns[at + 2];
    const w = turns[at + 3];
    const nx = x + hx * w - hz * y;
    const ny = y + hz * x - hx * z;
    const nz = z + hz * w + hx * y;
    const nw = w - hx * x - hz * z;
    const length = Math.hypot(nx, ny, nz, nw);
    turns[at] = nx / length;
    turns[at + 1] = ny / length;
    turns[at + 2] = nz / length;
    turns[at + 3] = nw / length;
  }

  private tire(i: number): void {
    const { rest, restTime, awakeTime } = this;
    const at = i * 3;
    awakeTime[i] += STEP;
    const dx = this.px[i] - rest[at];
    const dy = this.py[i] - rest[at + 1];
    const dz = this.pz[i] - rest[at + 2];
    const isMoving =
      dx * dx + dy * dy + dz * dz > REST_DISTANCE * REST_DISTANCE;
    if (isMoving || this.touches[i] === 0) {
      restTime[i] = 0;
      rest[at] = this.px[i];
      rest[at + 1] = this.py[i];
      rest[at + 2] = this.pz[i];
    } else {
      restTime[i] += STEP;
    }
    if (restTime[i] > REST_SECONDS) this.sleep(i);
    else if (awakeTime[i] > TIRED_SECONDS && this.touches[i] === 1) {
      const speed = Math.hypot(this.vx[i], this.vy[i], this.vz[i]);
      if (speed < 1.2 || awakeTime[i] > EXHAUSTED_SECONDS) this.sleep(i);
    }
  }
}
