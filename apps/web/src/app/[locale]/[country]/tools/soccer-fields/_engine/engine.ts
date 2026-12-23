import { Vector3 } from "three";

import type { BallSet } from "./patches";
import type { FieldView } from "./views";

import {
  BALL_RADIUS,
  BALLS_PER_FIELD,
  COLUMNS,
  FIELD,
  GOAL_HEIGHT,
  PITCH,
  ROW_PITCH,
  ROWS,
} from "../measure";
import { pourCenter } from "./arrange";
import {
  type CameraMargin,
  type CameraPose,
  FieldCamera,
  mixPoses,
} from "./camera";
import {
  cellAtPoint,
  fieldAtPoint,
  type FieldPlan,
  type Ground,
  planFields,
} from "./layout";
import {
  type Arrival,
  BOX_SIZE,
  type FieldRequest,
  type FieldResponse,
  type Foot,
  PATCH_MASK,
  POSE_SIZE,
  TIME_STEP,
} from "./messages";
import {
  type Box,
  type NamedArea,
  placeBehind,
  placeOnTop,
  type PlacedName,
} from "./names";
import { ballOnRay } from "./pick";
import { FieldRenderer, type FieldScene, type FieldTheme } from "./renderer";
import { PATCH_TEXTURE_WIDTH } from "./shaders";

/** The donation of a ball, and how far the ball is from the camera. */
interface BallAtPointer {
  /** -1 without a ball. */
  patch: number;
  distance: number;
}

export interface FieldEvents {
  onHover: (patch: number | null) => void;
  /** Also tells whether the patch lies in the left half of the picture. */
  onSelect: (patch: number | null, isOnLeft: boolean) => void;
  /** The browser can draw the field, or it cannot. */
  onReady: (works: boolean) => void;
  /** Parties, or halves of the money, that need a name on the field. */
  onLayout: (
    view: FieldView,
    parts: number[],
    /** The covered part of the field, when the picture does not show it all. */
    covered: Ground | null,
  ) => void;
  /** Donations that are big enough in the picture for a name. */
  onTiles: (patches: number[]) => void;
  /** Whether the reader moved the camera or the balls. */
  onChange: (state: { isCameraMoved: boolean; isMessy: boolean }) => void;
}

/** What lies on the field: balls of some years and the party colors. */
export interface FieldContent {
  set: BallSet;
  /** Hex colors, by party. */
  colors: string[];
}

interface Limits {
  loose: number;
  flights: number;
  samples: number;
}
const DESKTOP: Limits = { loose: 40_000, flights: 170_000, samples: 3 };
const PHONE: Limits = { loose: 9_000, flights: 40_000, samples: 1 };
/** Without a graphics card, only the balls that somebody pushes move. */
const SOFTWARE: Limits = { loose: 1_500, flights: 0, samples: 1 };

/** Sub-frames of the finished picture, and of one on a slow device. */
const FINE_SAMPLES = 48;
const FINE_SAMPLES_SLOW = 12;
const FINE_SAMPLES_SOFTWARE = 8;
/** The parts of the full resolution that slow devices get, step by step. */
const SHARPNESS = [1, 0.75, 0.55, 0.4];
/** Seconds of a frame that is too long, and of one that stops the page. */
const SLOW_FRAME = 0.024;
const STUCK_FRAME = 0.25;
/** The first frames also prepare the shaders, which can take seconds. */
const FIRST_FRAMES = 5;
/** Angles above the ground, in degrees: flatter shows more of the balls. */
const PITCH_ANGLES = [42, 45, 48, 51];
/** In front of a goal, the balls and the goal look best from lower down. */
const GOAL_PITCH_ANGLES = [34, 37, 40, 43];
/** A tall picture has room for a view from higher up. */
const TALL_GOAL_PITCH_ANGLES = [44, 48, 52, 56, 60];
const LABEL_ROWS = 2;
/** A tile of this size (pixels) has room for the plate of its donor. */
const PLATE_ROOM = { width: 130, height: 60 };
/** Free pixels between a plate and the edge of its tile, for both sides. */
const PLATE_SPACE = 12;
/** Pixels of a plate with the amount only, and of each line of the name. */
const PLATE_HEIGHT = 30;
const PLATE_LINE = 18;
/** Pixels that the person needs for a label. */
const PERSON_HEIGHT = 7;
/** After this many lost graphics contexts, the browser cannot draw. */
const MAX_RESTARTS = 3;
/**
 * Few names, so that the balls stay the picture. Each part of it has one at
 * most: across and down, on a big screen and on a phone.
 */
const NAME_PARTS = [3, 2] as const;
const NAME_PARTS_PHONE = [1, 3] as const;
/** The name of a small tile stands above it, on a pole of this length. */
const FLAG_POLE = 18;
/** Smaller tiles (pixels) are too hard to see for a name. */
const FLAG_TILE = 9;
const TILES_EVERY_MS = 120;
const BALL_AREA = PITCH * ROW_PITCH;
/** The camera never goes below the balls and never looks straight down. */
const MIN_PITCH = 15;
const MAX_PITCH = 88;
/** Turns for a drag across the height of the picture. */
const TURN_SPEED = Math.PI * 1.2;
const MARGIN: CameraMargin = { side: 0.008, top: 0.13, bottom: 0.035 };
const PARTY_MARGIN: CameraMargin = { side: 0.008, top: 0.28, bottom: 0.03 };
const FIELDS_MARGIN: CameraMargin = { side: 0.03, top: 0.06, bottom: 0.05 };
const GOAL_MARGIN: CameraMargin = { side: 0.01, top: 0.07, bottom: 0.08 };
const GOAL_PARTY_MARGIN: CameraMargin = { side: 0.01, top: 0.12, bottom: 0.08 };
/** The first balls are in the air already when the picture starts. */
const POUR_LEAD = 0.42;
/** Closest view: a few balls fill the picture. */
const MIN_DISTANCE = 2.2;
const FOOT_PIXELS = 20;
const MAX_FOOT = 4;
/** A pointer that moves less than this (in pixels) selects a donation. */
const CLICK_DISTANCE = 6;
/** The engine survives a move to the fullscreen dialog, but not longer. */
const DISPOSE_AFTER_MS = 1500;
const FAR_CELLS = new Uint32Array(0);

const easeInOut = (t: number) =>
  t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;

const hexToBytes = (hex: string): [number, number, number] => {
  const value = Number.parseInt(hex.slice(1, 7), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
};

/**
 * Donations to one party that lie side by side differ a little, so that each
 * one stays visible. The golden ratio keeps neighbors apart.
 */
const tint = (
  color: readonly [number, number, number],
  index: number,
  strength: number,
): [number, number, number] => {
  const step = (((index * 0.618034) % 1) * 2 - 1) * strength;
  const [r, g, b] = color.map((value) =>
    Math.min(255, Math.max(0, Math.round(value * (1 + step * 0.1) + step * 7))),
  );
  return [r, g, b];
};

/** The ground with balls, from the corner of the first field. */
const coveredPart = ({ covered, fields: [{ x, z }] }: FieldPlan): Ground => ({
  minX: covered.minX - x,
  maxX: covered.maxX - x,
  minZ: covered.minZ - z,
  maxZ: covered.maxZ - z,
});

const hasRoom = (tile: { width: number; height: number }): boolean =>
  tile.width >= PLATE_ROOM.width && tile.height >= PLATE_ROOM.height;

/** A name in the picture, by its middle in pixels. */
export interface PlacedLabel {
  kind: "part" | "tile" | "person";
  id: number;
  x: number;
  y: number;
  width: number;
  /** Length of the line down to the area with this name. */
  stem: number;
  /** Where this line stands, from the middle of the name. */
  pole: number;
  /** Lines for the name of a donor. Without any, only the amount is there. */
  lines: number;
}

/** What a drag does. `auto` pushes balls, or moves the camera without any. */
export type DragMode = "auto" | "pan" | "rotate";

interface Pointer {
  x: number;
  y: number;
  startX: number;
  startY: number;
  mode: "click" | "push" | "pan" | "rotate";
}

/**
 * Runs the field: worker, camera and pointer. React gives it a host element
 * and reads the events. No state goes through React per frame, and at rest no
 * frame runs at all.
 */
export class FieldEngine {
  private renderer: FieldRenderer | null = null;
  private worker: Worker | null = null;
  private disposal: ReturnType<typeof setTimeout> | undefined;
  private limits: Limits;
  private isSoftware = false;
  /** The place in `SHARPNESS`. */
  private sharpness = 0;

  private content: FieldContent | null = null;
  private looks: Uint8Array<ArrayBuffer> = new Uint8Array(0);
  private view: FieldView = "mixed";
  private plan: FieldPlan | null = null;
  private cells: Uint32Array = FAR_CELLS;
  private landed: Float32Array | null = null;

  /** Answers of an earlier run come too late and do not count. */
  private run = 0;
  private isArranging = false;
  private isPouring = false;
  /** Seconds since the balls started, and when the last one lands. */
  private time = 0;
  private flightSeconds = 0;

  private isStepping = false;
  private isResting = true;
  private stepTime = 0;
  private poses: Float32Array<ArrayBuffer> | null = null;
  private spare: Float32Array<ArrayBuffer> | null = null;
  private looseCount = 0;
  private foot: Foot | null = null;

  private readonly camera = new FieldCamera();
  private home: CameraPose = {
    x: 0,
    z: 0,
    distance: 200,
    yaw: 0,
    pitch: PITCH_ANGLES[0],
  };
  private pose = this.home;
  private goal = this.home;
  /** Start of the camera flight, when one runs. */
  private flight: { from: CameraPose; seconds: number; time: number } | null =
    null;
  private isCameraMoved = false;
  private isMessy = false;

  private width = 0;
  private height = 0;
  private pixelRatio = 1;
  private visible = false;
  private started = false;
  private frame = 0;
  private lastFrame = 0;
  private refined = 0;
  private slowFrames = 0;
  private stuckFrames = 0;
  private movingFrames = 0;
  private samples: number;
  private restarts = 0;

  private readonly pointers = new Map<number, Pointer>();
  private hovered = -1;
  private selected = -1;

  private readonly labels = new Map<number, HTMLElement>();
  private readonly tiles = new Map<number, HTMLElement>();
  private halfLine: SVGLineElement | null = null;
  private names: HTMLElement | null = null;
  private personLabel: HTMLElement | null = null;
  /** The names stay away while the balls are on their way. */
  private hidesNames = false;
  /** The picture shows everything, from any side. */
  private isFitted = true;
  /** The names in the picture, for the saved image. */
  private placed: PlacedLabel[] = [];
  /** The ground below each patch. */
  private boxes = new Float32Array(0);
  /** Patches with one donation, biggest first. */
  private bySize = new Uint32Array(0);
  private shownTiles: number[] = [];
  /** Pixels for the text of a tile in one line, and for its amount only. */
  private tileSizes = new Map<number, { width: number; height: number }>();
  private tilesTime = 0;
  private gizmo: ((yaw: number, pitch: number) => void) | null = null;
  private tip: HTMLElement | null = null;
  private tipPlace = { x: 0, y: 0 };
  private totalElement: HTMLElement | null = null;
  private shownTotal = -1;

  constructor(
    private readonly events: FieldEvents,
    private theme: FieldTheme,
    private formatTotal: (amount: number) => string,
    private reducedMotion: boolean,
    /** Fewer moving balls and a simpler picture, for phones. */
    private readonly simple: boolean,
  ) {
    this.limits = simple ? PHONE : DESKTOP;
    this.samples = this.limits.samples;
  }

  // ---- life cycle ----

  /** Puts the field into `host`. Returns false without WebGL 2. */
  attach(host: HTMLElement): boolean {
    clearTimeout(this.disposal);
    if (!this.renderer) {
      this.renderer = FieldRenderer.create(this.simple);
      if (!this.renderer) return false;
      if (this.renderer.isSoftware) this.useSoftware();
      this.renderer.setTheme(this.theme);
      this.watchContext(this.renderer);
      this.renderer.canvas.className = "absolute inset-0 size-full";
      const worker = new Worker(new URL("./field.worker.ts", import.meta.url), {
        type: "module",
      });
      worker.onmessage = ({ data }: MessageEvent<FieldResponse>) =>
        this.receive(data);
      worker.onerror = () => this.events.onReady(false);
      this.worker = worker;
      this.events.onReady(true);
      if (this.content) this.showContent(this.content);
    }
    host.insertBefore(this.renderer.canvas, host.firstChild);
    return true;
  }

  private useSoftware(): void {
    this.isSoftware = true;
    this.limits = SOFTWARE;
    this.samples = SOFTWARE.samples;
    this.sharpness = SHARPNESS.length - 2;
  }

  /** The picture changes at once, without a way in between. */
  private get isCalm(): boolean {
    return this.reducedMotion || this.isSoftware;
  }

  private get isSlow(): boolean {
    return this.sharpness > 0;
  }

  private get fineSamples(): number {
    if (this.isSoftware) return FINE_SAMPLES_SOFTWARE;
    return this.isSlow ? FINE_SAMPLES_SLOW : FINE_SAMPLES;
  }

  private resizeRenderer(): void {
    const ratio = this.pixelRatio * SHARPNESS[this.sharpness];
    this.renderer?.resize(this.width, this.height, ratio);
  }

  /** Phones take the graphics memory back from pages in the background. */
  private watchContext(renderer: FieldRenderer): void {
    renderer.canvas.addEventListener("webglcontextlost", () => {
      const host = renderer.canvas.parentElement;
      if (this.renderer !== renderer) return;
      const { width, height, pixelRatio } = this;
      renderer.canvas.remove();
      this.dispose();
      // without a host, the next `attach` starts again
      if (!host) return;
      const canRestart = this.restarts++ < MAX_RESTARTS;
      if (canRestart && this.attach(host)) {
        this.resize(width, height, pixelRatio);
      } else {
        this.events.onReady(false);
      }
    });
  }

  detach(): void {
    this.setVisible(false);
    this.pointers.clear();
    this.foot = null;
    this.renderer?.canvas.remove();
    this.disposal = setTimeout(() => this.dispose(), DISPOSE_AFTER_MS);
  }

  private dispose(): void {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.worker?.terminate();
    this.worker = null;
    this.renderer?.dispose();
    this.renderer = null;
    this.started = false;
    this.isArranging = false;
    this.width = 0;
  }

  private send(message: FieldRequest, transfer: Transferable[] = []): void {
    this.worker?.postMessage(message, transfer);
  }

  resize(width: number, height: number, pixelRatio: number): void {
    if (width < 1 || height < 1 || !this.renderer) return;
    const isSame =
      width === this.width &&
      height === this.height &&
      pixelRatio === this.pixelRatio;
    if (isSame) return;
    this.width = width;
    this.height = height;
    this.pixelRatio = pixelRatio;
    this.resizeRenderer();
    this.camera.setAspect(width / height);
    if (this.started && this.plan) {
      const { perRow } = this.plan;
      const next = this.makePlan();
      // another number of fields side by side needs new places
      if (next && next.perRow !== perRow) this.arrange("still");
      else this.aimHome();
    }
    this.begin();
    this.wake();
  }

  setVisible(visible: boolean): void {
    if (visible === this.visible) return;
    this.visible = visible;
    if (visible) {
      this.begin();
      this.wake();
      return;
    }
    cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  setTheme(theme: FieldTheme): void {
    this.theme = theme;
    this.renderer?.setTheme(theme);
    this.wake();
  }

  setReducedMotion(reducedMotion: boolean): void {
    this.reducedMotion = reducedMotion;
  }

  setFormat(formatTotal: (amount: number) => string): void {
    this.formatTotal = formatTotal;
    this.shownTotal = -1;
    this.wake();
  }

  // ---- content ----

  setContent(content: FieldContent): void {
    if (content === this.content) return;
    this.content = content;
    this.selected = -1;
    this.setHovered(-1);
    this.events.onSelect(null, false);
    if (this.renderer) this.showContent(content);
    this.showTotal();
  }

  private showContent({ set, colors }: FieldContent): void {
    const count = set.patches.length;
    const rows = Math.max(1, Math.ceil(count / PATCH_TEXTURE_WIDTH));
    this.looks = new Uint8Array(rows * PATCH_TEXTURE_WIDTH * 4);
    const bytes = colors.map(hexToBytes);
    set.patches.forEach(({ party, bundle, balls }, i) => {
      const strength = bundle ? 0 : Math.min(1, 0.4 + Math.log2(balls + 1) / 9);
      this.looks.set(tint(bytes[party], i, strength), i * 4);
    });
    this.updateLooks();
    this.bySize = Uint32Array.from(
      set.patches.flatMap(({ bundle }, i) => (bundle ? [] : [i])),
    ).sort((a, b) => set.patches[b].balls - set.patches[a].balls);
    this.setTiles([]);
    this.tileSizes.clear();
    this.send({
      type: "load",
      patchBalls: Uint32Array.from(set.patches, ({ balls }) => balls),
      isBundle: Uint8Array.from(set.patches, ({ bundle }) => (bundle ? 1 : 0)),
      parties: Uint8Array.from(set.patches, ({ party }) => party),
      maxLoose: this.limits.loose,
    });
    this.isCameraMoved = false;
    if (this.started) this.arrange("pour");
    else this.begin();
  }

  /** Starts once: with content, visible and with a size. */
  private begin(): void {
    const isReady = this.visible && this.width > 0 && this.content;
    if (this.started || !isReady) return;
    this.started = true;
    this.arrange("pour");
  }

  // ---- views ----

  setView(view: FieldView): void {
    if (view === this.view) return;
    this.view = view;
    this.setHovered(-1);
    if (this.started) this.arrange("move");
  }

  /** Brings all balls back to their place, or lets them fall once more. */
  replay(): void {
    if (!this.started) return;
    this.isCameraMoved = false;
    this.arrange(this.looseCount > 0 ? "move" : "pour");
  }

  private makePlan(): FieldPlan | null {
    if (!this.content || this.width === 0) return null;
    return planFields(
      this.content.set.parties.map(({ balls }) => balls),
      this.view,
      this.width / this.height,
    );
  }

  private arrange(arrival: Arrival): void {
    const plan = this.makePlan();
    if (!plan || !this.worker) return;
    this.plan = plan;
    this.isArranging = true;
    this.isStepping = false;
    this.foot = null;
    this.events.onLayout(
      plan.view,
      plan.anchors.map(({ part }) => part),
      plan.region.isAtGoal ? coveredPart(plan) : null,
    );
    this.setTiles([]);
    const isStill = this.isCalm || arrival === "still" || plan.balls === 0;
    this.hidesNames = !isStill;
    this.isPouring = arrival === "pour" && !isStill;
    if (this.isPouring) {
      // the camera waits close to the empty ground for the first balls
      this.renderer?.setGround(plan);
      this.looseCount = 0;
      this.home = this.homePose();
      this.flight = null;
      this.pose = this.closePose(plan);
      this.goal = this.pose;
      this.wake();
    }
    this.send({
      type: "arrange",
      run: ++this.run,
      plan,
      arrival: isStill ? "still" : arrival,
      maxFlights: this.limits.flights,
    });
  }

  private receive(message: FieldResponse): void {
    if (message.run !== this.run) {
      if (message.type === "stepped") this.spare = message.poses;
      return;
    }
    if (message.type === "arranged") {
      const { cells, leaving, flights, landed, seconds, boxes } = message;
      if (!this.plan) return;
      this.isArranging = false;
      this.cells = cells;
      this.landed = landed;
      this.boxes = boxes;
      this.time = this.isPouring ? POUR_LEAD : 0;
      this.flightSeconds = seconds;
      this.looseCount = 0;
      this.isResting = true;
      this.poses = null;
      this.renderer?.setPlan(this.plan, cells, leaving, flights, seconds);
      this.aimHome();
      if (this.isPouring) this.flyIn(this.plan, seconds);
      this.report(false);
      this.wake();
      return;
    }
    this.isStepping = false;
    this.isResting = message.isResting;
    this.spare = this.poses;
    this.poses = message.poses;
    this.looseCount = message.count;
    this.renderer?.setLoose(message.poses, message.count, message.emptied);
    if (message.count > 0) this.report(true);
    this.wake();
  }

  private report(isMessy: boolean): void {
    this.isMessy = isMessy;
    this.events.onChange({ isCameraMoved: this.isCameraMoved, isMessy });
  }

  // ---- camera ----

  /** Shows everything from one side. */
  private fitPose(yaw: number, pitch: number): CameraPose {
    if (!this.plan) return this.home;
    const { region, fields, shown, view } = this.plan;
    const isParties = view === "parties";
    if (region.isAtGoal) {
      const margin = isParties ? GOAL_PARTY_MARGIN : GOAL_MARGIN;
      const [{ x, z }] = fields;
      const middle = z + FIELD.width / 2;
      const tops = [-1, 1].map(
        (side) =>
          new Vector3(
            x,
            GOAL_HEIGHT + 0.2,
            middle + (side * FIELD.goalWidth) / 2,
          ),
      );
      return this.camera.fit(shown, yaw, pitch, margin, tops);
    }
    // the names need space only when the parties lie side by side
    const isBeside = isParties && Math.abs(Math.cos(yaw)) > 0.6;
    const oneMargin = isBeside ? PARTY_MARGIN : MARGIN;
    const margin = fields.length > 1 ? FIELDS_MARGIN : oneMargin;
    return this.camera.fit(shown, yaw, pitch, margin);
  }

  private homePose(): CameraPose {
    if (!this.plan) return this.home;
    const { region, fields } = this.plan;
    const isTall = this.width / this.height < 0.95;
    const isAlong = region.isAtGoal || (isTall && fields.length === 1);
    const goalAngles = isTall ? TALL_GOAL_PITCH_ANGLES : GOAL_PITCH_ANGLES;
    const angles = region.isAtGoal ? goalAngles : PITCH_ANGLES;
    const yaw = isAlong ? Math.PI / 2 : 0;
    const poses = angles.map((pitch) => this.fitPose(yaw, pitch));
    const closest = Math.min(...poses.map(({ distance }) => distance));
    // the steepest one that does not make the field smaller uses the space
    return (
      poses.findLast(({ distance }) => distance < closest * 1.03) ?? poses[0]
    );
  }

  private aimHome(): void {
    this.home = this.homePose();
    if (this.isCameraMoved) return;
    this.isFitted = true;
    const isFirst = this.lastFrame === 0;
    this.goal = this.home;
    if (isFirst || this.isCalm) this.pose = this.home;
    this.flight = null;
  }

  private closePose(plan: FieldPlan): CameraPose {
    const distance = Math.min(this.home.distance, 7);
    return { ...this.home, ...pourCenter(plan), distance, pitch: 34 };
  }

  /** Starts close to the first balls and moves away while more balls fall. */
  private flyIn(plan: FieldPlan, seconds: number): void {
    const from = this.closePose(plan);
    this.pose = from;
    this.flight = { from, seconds: (seconds - POUR_LEAD) * 0.92, time: 0 };
  }

  /** Whether the picture shows everything, so that a wheel can scroll on. */
  get isZoomedOut(): boolean {
    return this.isFitted || this.goal.distance >= this.home.distance * 0.99;
  }

  zoom(factor: number, x = this.width / 2, y = this.height / 2): void {
    this.flight = null;
    const { goal, camera } = this;
    const farthest = Math.max(this.home.distance * 1.25, 230);
    const distance = Math.min(
      farthest,
      Math.max(MIN_DISTANCE, goal.distance / factor),
    );
    camera.look(goal);
    const before = camera.groundAt(...this.toView(x, y));
    const next = { ...goal, distance };
    camera.look(next);
    const after = camera.groundAt(...this.toView(x, y));
    // the place under the pointer stays there
    if (before && after) {
      next.x += before.x - after.x;
      next.z += before.z - after.z;
    }
    this.isFitted = false;
    this.moveTo(next);
  }

  /** Turns the camera around the middle of the picture, in radians. */
  rotateBy(yaw: number, pitch: number): void {
    this.flight = null;
    const angle = this.goal.pitch + (pitch * 180) / Math.PI;
    this.moveTo({
      ...this.goal,
      yaw: this.goal.yaw + yaw,
      pitch: Math.min(MAX_PITCH, Math.max(MIN_PITCH, angle)),
    });
  }

  /** Looks from one side. Without a `yaw`, only the height changes. */
  turnTo(pitch: number, yaw = this.goal.yaw): void {
    // the short way around, also after several turns
    const turn = yaw - this.goal.yaw;
    const next = this.goal.yaw + Math.atan2(Math.sin(turn), Math.cos(turn));
    this.flight = null;
    // who looks at a detail keeps it in the picture
    const pose = this.isZoomedOut ? this.fitPose(next, pitch) : this.goal;
    this.moveTo({ ...pose, yaw: next, pitch });
  }

  /** Whether the camera looks from this side already. */
  looksFrom(pitch: number, yaw: number): boolean {
    const turn = yaw - this.goal.yaw;
    const isSameSide = Math.cos(turn) > 0.996;
    return isSameSide && Math.abs(this.goal.pitch - pitch) < 5;
  }

  /** Tells the gizmo after each frame how the camera is turned. */
  setGizmo(show: ((yaw: number, pitch: number) => void) | null): void {
    this.gizmo = show;
    show?.(this.pose.yaw, this.pose.pitch);
  }

  resetCamera(): void {
    this.isCameraMoved = false;
    this.isFitted = true;
    this.flight = null;
    // the short way back, also after several turns
    const turn = this.pose.yaw - this.home.yaw;
    const full = Math.round(turn / (Math.PI * 2)) * Math.PI * 2;
    this.pose = { ...this.pose, yaw: this.pose.yaw - full };
    this.goal = this.home;
    this.report(this.isMessy);
    this.wake();
  }

  private moveTo(pose: CameraPose): void {
    const reach = 40;
    const { fields } = this.plan ?? { fields: [{ x: -52, z: -34 }] };
    const limitX = -fields[0].x + reach;
    const limitZ = -fields[0].z + reach;
    this.goal = {
      ...pose,
      x: Math.min(limitX, Math.max(-limitX, pose.x)),
      z: Math.min(limitZ, Math.max(-limitZ, pose.z)),
    };
    if (this.isCalm) this.pose = this.goal;
    if (!this.isCameraMoved) {
      this.isCameraMoved = true;
      this.report(this.isMessy);
    }
    this.wake();
  }

  // ---- balls ----

  private get isFlying(): boolean {
    return this.isArranging || this.time < this.flightSeconds;
  }

  /** Kicks the balls in the middle of the picture into the air. */
  kick(): void {
    if (this.isFlying || !this.plan || this.plan.balls === 0) return;
    this.camera.look(this.pose);
    const place = this.isCameraMoved ? this.camera.groundAt(0, 0) : null;
    const { covered } = this.plan;
    const across = Math.hypot(
      covered.maxX - covered.minX,
      covered.maxZ - covered.minZ,
    );
    const seen = Math.min(across, this.pose.distance * 0.9);
    const spot = () => 0.3 + 0.4 * Math.random();
    const x = place?.x ?? covered.minX + (covered.maxX - covered.minX) * spot();
    const z = place?.z ?? covered.minZ + (covered.maxZ - covered.minZ) * spot();
    this.send({
      type: "kick",
      x,
      z,
      radius: Math.max(0.5, Math.min(9, seen * 0.11)),
      speed: Math.min(17, Math.max(3.4, Math.sqrt(20 * seen * 0.12))),
      goal: this.nearestGoal(x, z),
    });
    this.isResting = false;
    this.wake();
  }

  private nearestGoal(x: number, z: number): { x: number; z: number } {
    const goals = (this.plan?.fields ?? []).flatMap((field) =>
      [0, FIELD.length].map((along) => ({
        x: field.x + along,
        z: field.z + FIELD.width / 2,
      })),
    );
    let best = { x, z };
    let nearest = Infinity;
    for (const goal of goals) {
      const distance = Math.hypot(goal.x - x, goal.z - z);
      if (distance >= nearest) continue;
      nearest = distance;
      best = goal;
    }
    return best;
  }

  /** The patch that a ray through a point of the picture hits first. */
  private patchAt(x: number, y: number): number {
    if (!this.plan || this.isFlying) return -1;
    const [viewX, viewY] = this.toView(x, y);
    this.camera.look(this.pose);
    const { position } = this.camera.three;
    const ray = new Vector3(viewX, viewY, 0.5)
      .unproject(this.camera.three)
      .sub(position)
      .normalize();
    const loose = this.looseAt(position, ray);
    const resting = this.restingAt(position, ray);
    return resting.distance < loose.distance ? resting.patch : loose.patch;
  }

  private restingAt(eye: Vector3, ray: Vector3): BallAtPointer {
    const nothing = { patch: -1, distance: Infinity };
    const place = this.camera.groundOn(ray, BALL_RADIUS * 1.4);
    if (!this.plan || !place) return nothing;
    const { fields, perRow } = this.plan;
    const field = fieldAtPoint(fields, perRow, place.x, place.z);
    if (field < 0) return nothing;
    const patchOf = (column: number, row: number) =>
      this.patchInCell(field, column, row);
    const hit = ballOnRay(
      fields[field],
      eye,
      ray,
      (column, row) => patchOf(column, row) >= 0,
    );
    if (hit) {
      return { patch: patchOf(hit.column, hit.row), distance: hit.distance };
    }
    // the small gaps between the balls belong to the donation too
    return {
      patch: this.patchIn(field, place.x, place.z),
      distance: Math.hypot(place.x - eye.x, eye.y, place.z - eye.z),
    };
  }

  /** The patch that lies on a place of a field, or -1. */
  private patchIn(field: number, x: number, z: number): number {
    if (!this.plan) return -1;
    const [column, row] = cellAtPoint(this.plan.fields[field], x, z);
    return this.patchInCell(field, column, row);
  }

  private patchInCell(field: number, column: number, row: number): number {
    if (column < 0 || row < 0 || column >= COLUMNS || row >= ROWS) return -1;
    const cell = field * BALLS_PER_FIELD + row * COLUMNS + column;
    return (this.cells[cell] & PATCH_MASK) - 1;
  }

  private looseAt(eye: Vector3, ray: Vector3): BallAtPointer {
    const { poses, looseCount } = this;
    if (!poses) return { patch: -1, distance: Infinity };
    let distance = Infinity;
    let patch = -1;
    for (let i = 0, at = 0; i < looseCount; i++, at += POSE_SIZE) {
      const dx = poses[at] - eye.x;
      const dy = poses[at + 1] - eye.y;
      const dz = poses[at + 2] - eye.z;
      const along = dx * ray.x + dy * ray.y + dz * ray.z;
      if (along >= distance) continue;
      const off = dx * dx + dy * dy + dz * dz - along * along;
      if (off > BALL_RADIUS * BALL_RADIUS) continue;
      distance = along;
      patch = poses[at + 7];
    }
    return { patch, distance };
  }

  // ---- pointer ----

  /** From pixels to -1 to 1, with y up. */
  private toView(x: number, y: number): [x: number, y: number] {
    return [(x / this.width) * 2 - 1, 1 - (y / this.height) * 2];
  }

  private get metersPerPixel(): number {
    const { fov } = this.camera.three;
    const height = 2 * Math.tan((fov * Math.PI) / 360) * this.pose.distance;
    return height / Math.max(1, this.height);
  }

  pointerDown(id: number, x: number, y: number, drag: DragMode): void {
    const automatic = this.isNearBall(x, y) ? "click" : "pan";
    this.pointers.set(id, {
      x,
      y,
      startX: x,
      startY: y,
      mode: drag === "auto" ? automatic : drag,
    });
    if (this.pointers.size > 1) this.foot = null;
  }

  private isNearBall(x: number, y: number): boolean {
    for (const [dx, dy] of [
      [0, 0],
      [-FOOT_PIXELS, 0],
      [FOOT_PIXELS, 0],
      [0, -FOOT_PIXELS],
      [0, FOOT_PIXELS],
    ]) {
      if (this.patchAt(x + dx, y + dy) >= 0) return true;
    }
    return false;
  }

  pointerMove(id: number, x: number, y: number): void {
    const pointer = this.pointers.get(id);
    if (!pointer) {
      this.tipPlace = { x, y };
      this.setHovered(this.patchAt(x, y));
      this.placeTip();
      return;
    }
    const others = [...this.pointers].filter(([other]) => other !== id);
    if (others.length > 0) {
      this.pinch(pointer, others[0][1], x, y);
      return;
    }
    const moved = Math.hypot(x - pointer.startX, y - pointer.startY);
    if (moved < CLICK_DISTANCE && pointer.mode !== "push") return;
    if (pointer.mode === "click") pointer.mode = "push";
    if (pointer.mode === "rotate") {
      const speed = TURN_SPEED / this.height;
      this.rotateBy((pointer.x - x) * speed, (y - pointer.y) * speed);
    } else if (pointer.mode === "pan") {
      this.panBy(pointer, x, y);
    } else {
      this.camera.look(this.pose);
      const place = this.camera.groundAt(...this.toView(x, y), BALL_RADIUS);
      const radius = FOOT_PIXELS * this.metersPerPixel;
      if (place) {
        this.foot = {
          ...place,
          radius: Math.min(MAX_FOOT, Math.max(BALL_RADIUS * 1.6, radius)),
        };
      }
      this.setHovered(-1);
      this.wake();
    }
    pointer.x = x;
    pointer.y = y;
  }

  private panBy(from: { x: number; y: number }, x: number, y: number): void {
    this.flight = null;
    this.camera.look(this.goal);
    const before = this.camera.groundAt(...this.toView(from.x, from.y));
    const after = this.camera.groundAt(...this.toView(x, y));
    if (!before || !after) return;
    this.isFitted = false;
    this.moveTo({
      ...this.goal,
      x: this.goal.x + before.x - after.x,
      z: this.goal.z + before.z - after.z,
    });
  }

  private pinch(pointer: Pointer, other: Pointer, x: number, y: number): void {
    const before = Math.hypot(pointer.x - other.x, pointer.y - other.y);
    const after = Math.hypot(x - other.x, y - other.y);
    const twist =
      Math.atan2(y - other.y, x - other.x) -
      Math.atan2(pointer.y - other.y, pointer.x - other.x);
    const middle = (a: number, b: number) => (a + b) / 2;
    const from = {
      x: middle(pointer.x, other.x),
      y: middle(pointer.y, other.y),
    };
    const to = { x: middle(x, other.x), y: middle(y, other.y) };
    pointer.x = x;
    pointer.y = y;
    pointer.mode = "pan";
    other.mode = "pan";
    this.panBy(from, to.x, to.y);
    if (before < 10 || after < 10) return;
    this.zoom(after / before, to.x, to.y);
    this.rotateBy(Math.atan2(Math.sin(twist), Math.cos(twist)), 0);
  }

  pointerUp(id: number, isCancelled = false): void {
    const pointer = this.pointers.get(id);
    this.pointers.delete(id);
    this.foot = null;
    if (!pointer || isCancelled) return;
    const moved = Math.hypot(
      pointer.x - pointer.startX,
      pointer.y - pointer.startY,
    );
    if (moved >= CLICK_DISTANCE) return;
    if (pointer.mode === "push" || pointer.mode === "rotate") return;
    const patch = this.patchAt(pointer.x, pointer.y);
    const isOnLeft = pointer.x < this.width / 2;
    this.events.onSelect(patch >= 0 ? patch : null, isOnLeft);
  }

  pointerLeave(): void {
    this.setHovered(-1);
  }

  private setHovered(patch: number): void {
    if (patch === this.hovered) return;
    this.hovered = patch;
    this.showHover();
    this.events.onHover(patch >= 0 ? patch : null);
    this.wake();
  }

  /** A selected tile stands out already. */
  private showHover(): void {
    const isSelected = this.hovered === this.selected;
    this.renderer?.setHover(isSelected ? -1 : this.hovered);
  }

  setSelected(patch: number | null): void {
    this.selected = patch ?? -1;
    this.showHover();
    this.updateLooks();
  }

  /** Makes everything pale that does not belong to the selected balls. */
  private updateLooks(): void {
    if (!this.content || this.looks.length === 0) return;
    const { patches } = this.content.set;
    const chosen = patches[this.selected];
    patches.forEach((patch, i) => {
      let isShown = true;
      if (chosen) {
        isShown =
          patch === chosen ||
          (chosen.donor !== null && patch.donor === chosen.donor) ||
          (chosen.bundle !== undefined &&
            patch.bundle !== undefined &&
            patch.party === chosen.party);
      }
      const seam = Math.min(1, Math.max(0, Math.log2(patch.balls / 7) / 4));
      this.looks[i * 4 + 3] = isShown ? 128 + Math.round(seam * 127) : 36;
    });
    this.renderer?.setPatches(this.looks);
    this.wake();
  }

  // ---- elements above the picture ----

  setLabel(party: number, element: HTMLElement | null): void {
    if (element) this.labels.set(party, element);
    else this.labels.delete(party);
    this.wake();
  }

  setTile(patch: number, element: HTMLElement | null): void {
    if (element) this.tiles.set(patch, element);
    else this.tiles.delete(patch);
    this.wake();
  }

  /** Holds all names, to hide them until the balls lie on the field. */
  setNames = (element: HTMLElement | null): void => {
    this.names = element;
    this.wake();
  };

  setPersonLabel = (element: HTMLElement | null): void => {
    this.personLabel = element;
    this.wake();
  };

  setHalfLine = (element: SVGLineElement | null): void => {
    this.halfLine = element;
    this.wake();
  };

  setTip = (element: HTMLElement | null): void => {
    this.tip = element;
    this.placeTip();
  };

  setTotalElement = (element: HTMLElement | null): void => {
    this.totalElement = element;
    this.shownTotal = -1;
    this.showTotal();
  };

  private placeTip(): void {
    if (!this.tip) return;
    const { x, y } = this.tipPlace;
    const half = this.tip.offsetWidth / 2;
    const left = Math.min(this.width - half - 6, Math.max(half + 6, x));
    const isLow = y > this.tip.offsetHeight + 24;
    const top = isLow ? y - this.tip.offsetHeight - 16 : y + 22;
    this.tip.style.transform = `translate(${left.toFixed(1)}px, ${top.toFixed(1)}px) translateX(-50%)`;
  }

  /** Whether the areas lie side by side in the picture, with ground behind. */
  private get hasRoomForNames(): boolean {
    if (!this.plan || this.plan.fields.length > 1) return false;
    const { yaw } = this.pose;
    const isZ = this.plan.region.axis === "z";
    return Math.abs(isZ ? Math.sin(yaw) : Math.cos(yaw)) > 0.6;
  }

  private toPixels(at: { x: number; y: number }): { x: number; y: number } {
    return {
      x: ((at.x + 1) / 2) * this.width,
      y: ((1 - at.y) / 2) * this.height,
    };
  }

  /**
   * The halves of the money have their names behind the balls, or beside them
   * when one half lies behind the other.
   */
  private halfPlaces() {
    if (!this.plan) return [];
    const { anchors, covered } = this.plan;
    const sideX = Math.sin(this.pose.yaw);
    const sideZ = Math.cos(this.pose.yaw);
    if (this.hasRoomForNames) {
      const far = sideZ > 0 ? covered.minZ : covered.maxZ;
      return anchors.map(({ part, x }) => ({
        part,
        ...this.pixelsOf(x, far),
        lift: 20,
        side: 0,
      }));
    }
    const edges = anchors.map(({ part, x }) => {
      const at = this.pixelsOf(x, sideX > 0 ? covered.minZ : covered.maxZ);
      return { part, ...at, lift: 0, side: 1 };
    });
    const hasRoom = edges.every(({ part, x }) => {
      const width = this.labels.get(part)?.offsetWidth ?? 0;
      return x + width + 14 < this.width;
    });
    if (hasRoom) return edges;
    // on a phone, one name lies behind the balls and the other in front
    const middle = (covered.minX + covered.maxX) / 2;
    const depth = (covered.minZ + covered.maxZ) / 2;
    const center = this.pixelsOf(middle, depth).y;
    return anchors.map(({ part, x }) => {
      const end = x < middle ? covered.minX : covered.maxX;
      const at = this.pixelsOf(end, depth);
      return { part, ...at, lift: at.y < center ? 24 : -24, side: 0 };
    });
  }

  /** The visible far ends of the areas that lie side by side. */
  private areasBehind(height: number): NamedArea[] {
    if (!this.plan) return [];
    const { anchors, covered, region } = this.plan;
    const isAlongX = region.axis === "x";
    const isFlipped = isAlongX
      ? Math.cos(this.pose.yaw) < 0
      : Math.sin(this.pose.yaw) < 0;
    const [farX, nearX] = isFlipped
      ? [covered.maxX, covered.minX]
      : [covered.minX, covered.maxX];
    const [farZ, nearZ] = isFlipped
      ? [covered.maxZ, covered.minZ]
      : [covered.minZ, covered.maxZ];
    const top = height + 8;
    return anchors.flatMap(({ part, from, to }) => {
      const element = this.labels.get(part);
      if (!element) return [];
      const ends = [from, to].map((end) => {
        const far = isAlongX
          ? this.pixelsOf(end.x, farZ)
          : this.pixelsOf(farX, end.z);
        if (far.y >= top) return far;
        // the far end is above the picture, so the name stays at the top
        const near = isAlongX
          ? this.pixelsOf(end.x, nearZ)
          : this.pixelsOf(nearX, end.z);
        const t = (top - far.y) / Math.max(1, near.y - far.y);
        return { x: far.x + (near.x - far.x) * t, y: top };
      });
      const left = Math.max(6, Math.min(ends[0].x, ends[1].x));
      const right = Math.min(this.width - 6, Math.max(ends[0].x, ends[1].x));
      const y = (ends[0].y + ends[1].y) / 2;
      if (right - left < 1 || y > this.height) return [];
      return [{ id: part, left, right, y, width: element.offsetWidth }];
    });
  }

  /** Names of parties: a small one never has a name without the bigger ones. */
  private placeParties(taken: readonly Box[]): PlacedName[] {
    const { value: first } = this.labels.values().next();
    if (!this.plan || !first) return [];
    const { width } = this;
    const height = first.offsetHeight;
    const space = { width, height, taken };
    if (this.hasRoomForNames) {
      return placeBehind(this.areasBehind(height), space);
    }
    const areas = this.plan.anchors.flatMap(({ part, x, z }) => {
      const element = this.labels.get(part);
      const at = this.pixelsOf(x, z);
      const isSeen = at.x > 0 && at.x < width && at.y > 0 && at.y < this.height;
      if (!element || !isSeen) return [];
      return [{ id: part, ...at, width: element.offsetWidth }];
    });
    return placeOnTop(areas, space);
  }

  private pixelsOf(x: number, z: number): { x: number; y: number } {
    return this.toPixels(this.camera.project(x, 0, z));
  }

  private placeLabels(): void {
    if (this.names) {
      const isEarly =
        this.hidesNames &&
        (this.isArranging || this.time < this.flightSeconds * 0.9);
      // away at once, and back softly
      this.names.style.transitionDuration = isEarly ? "0s" : "";
      this.names.style.opacity = isEarly ? "0" : "1";
    }
    // the gizmo and the buttons below it
    const taken = this.simple
      ? [{ x: this.width - 40, y: 80, half: 36, height: 160 }]
      : [
          { x: this.width - 52, y: 52, half: 42, height: 88 },
          { x: this.width - 28, y: 155, half: 18, height: 120 },
        ];
    // and what one ball stands for
    taken.push({ x: 68, y: this.height - 28, half: 60, height: 36 });
    this.placed = [];
    const show = (
      element: HTMLElement,
      { x, y, stem, pole }: Omit<PlacedName, "id">,
    ) => {
      element.style.visibility = "visible";
      element.style.setProperty("--stem", `${stem.toFixed(1)}px`);
      element.style.setProperty("--pole", `${pole.toFixed(1)}px`);
      element.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
    };
    const place = (
      element: HTMLElement,
      { kind, id, x, y, width, lines }: Omit<PlacedLabel, "stem" | "pole">,
      height: number,
      maxRows: number,
      /** From the lowest row down to what has this name. */
      drop = 0,
      /** From the middle of the name to its pole. */
      pole = 0,
    ): boolean => {
      const half = width / 2;
      const isFree = (middle: number) =>
        middle > height / 2 + 2 &&
        middle < this.height - height / 2 - 2 &&
        taken.every(
          (other) =>
            Math.abs(other.x - x) > other.half + half + 3 ||
            Math.abs(other.y - middle) > (other.height + height) / 2 + 1,
        );
      let row = 0;
      while (row < maxRows && !isFree(y - row * (height + 3))) row++;
      const isShown = row < maxRows;
      element.style.visibility = isShown ? "visible" : "hidden";
      if (!isShown) return false;
      const lift = row * (height + 3);
      const stem = lift + drop;
      taken.push({ x, y: y - lift, half, height });
      const label = { kind, id, x, y: y - lift, width, lines };
      this.placed.push({ ...label, stem, pole });
      // a line leads from a higher name down to its area
      show(element, { x, y: y - lift, stem, pole });
      return true;
    };

    const inside = (x: number, width: number) =>
      Math.min(this.width - width / 2 - 4, Math.max(width / 2 + 4, x));
    if (this.plan?.view === "parties") {
      const boxes = taken.map(({ x, y, half, height }) => ({
        left: x - half,
        right: x + half,
        top: y - height / 2,
        bottom: y + height / 2,
      }));
      const names = new Map(
        this.placeParties(boxes).map((name) => [name.id, name]),
      );
      for (const [id, element] of this.labels) {
        const name = names.get(id);
        if (!name) {
          element.style.visibility = "hidden";
          continue;
        }
        show(element, name);
        const { offsetWidth: width, offsetHeight: height } = element;
        const { x, y } = name;
        taken.push({ x, y, half: width / 2, height });
        this.placed.push({ kind: "part", width, lines: 0, ...name });
      }
    } else {
      for (const { part, x, y, lift, side } of this.halfPlaces()) {
        const element = this.labels.get(part);
        if (!element) continue;
        const { offsetWidth: width, offsetHeight: height } = element;
        const at = {
          x: inside(x + side * (width / 2 + 10), width),
          y: y - lift,
        };
        const label = { kind: "part" as const, id: part, width, lines: 1 };
        place(element, { ...label, ...at }, height, LABEL_ROWS);
      }
    }
    if (this.personLabel && this.plan) {
      const element = this.personLabel;
      const { offsetWidth: width, offsetHeight: height } = element;
      const { x, z } = this.plan.person;
      const foot = this.pixelsOf(x, z);
      const head = this.toPixels(this.camera.project(x, 1.8, z));
      const side = Math.max(5, (foot.y - head.y) * 0.27) + width / 2 + 5;
      // the person leans to a side at the edge of the picture
      const [first, last] = [
        Math.min(foot.x, head.x),
        Math.max(foot.x, head.x),
      ];
      const y = (foot.y + head.y) / 2;
      const left = { x: first - side, y };
      const right = { x: last + side, y };
      const below = { x: inside(foot.x, width), y: foot.y + 16 };
      // in front of a goal, the balls lie on the right of the person
      const beside = this.plan.region.isAtGoal ? [left] : [right, left];
      const places = this.simple ? [below] : [...beside, below];
      const label = { kind: "person" as const, id: 0, width, lines: 0 };
      const isShown =
        // nobody can compare the balls with a person of a few pixels
        foot.y - head.y >= PERSON_HEIGHT &&
        places.some(
          (at) =>
            at.x - width / 2 >= 3 &&
            at.x + width / 2 <= this.width - 3 &&
            place(element, { ...label, ...at }, height, 1),
        );
      if (!isShown) element.style.visibility = "hidden";
    }
    // all reads come before the writes, so that the page has one layout only
    for (const [id, element] of this.tiles) {
      if (this.tileSizes.has(id)) continue;
      const { offsetWidth: width, offsetHeight: height } = element;
      this.tileSizes.set(id, { width, height });
    }
    for (const id of this.shownTiles) {
      const element = this.tiles.get(id);
      const size = this.tileSizes.get(id);
      if (!element || !size) continue;
      const { width, height } = size;
      const tile = this.shownPart(this.tilePlace(id));
      const isInside =
        width + PLATE_SPACE <= tile.width &&
        height + PLATE_SPACE <= tile.height;
      element.dataset.flag = String(!isInside);
      const lines = Math.round((height - PLATE_HEIGHT) / PLATE_LINE);
      const label = { kind: "tile" as const, id, width, lines };
      if (isInside) {
        // the name moves down in a tile that starts above the picture
        const free = (tile.height - height) / 2 - 4;
        const y = Math.min(tile.y + free, Math.max(tile.y, height / 2 + 4));
        place(element, { ...label, x: tile.x, y }, height, 1);
        continue;
      }
      // the biggest donation has its name behind the field
      const foot = this.isPinned(id) ? this.edgeBehind(id) - 2 : tile.y;
      const bottom = this.isPinned(id) ? foot : foot - FLAG_POLE;
      const x = inside(tile.x, width);
      const at = { ...label, x, y: bottom - height / 2 };
      place(element, at, height, 2, tile.y - bottom, tile.x - x);
    }
    this.placeHalfLine();
  }

  /** Where the balls end behind a tile, in pixels from the top. */
  private edgeBehind(patch: number): number {
    if (!this.plan) return 0;
    const { covered } = this.plan;
    const isBack = Math.cos(this.pose.yaw) > 0;
    const z = isBack ? covered.minZ : covered.maxZ;
    return this.pixelsOf(this.boxOf(patch).x, z).y;
  }

  /** The line between the two halves of the money. */
  private placeHalfLine(): void {
    const line = this.halfLine;
    if (!line) return;
    const half = this.isFlying ? null : this.plan?.half;
    const ends = half && this.camera.projectLine(half.from, half.to);
    line.style.opacity = ends ? "1" : "0";
    if (!ends) return;
    const [from, to] = ends.map((end) => this.toPixels(end));
    line.setAttribute("x1", from.x.toFixed(1));
    line.setAttribute("y1", from.y.toFixed(1));
    line.setAttribute("x2", to.x.toFixed(1));
    line.setAttribute("y2", to.y.toFixed(1));
  }

  // ---- names on the tiles ----

  private boxOf(patch: number) {
    const [minX, minZ, maxX, maxZ] = this.boxes.subarray(
      patch * BOX_SIZE,
      (patch + 1) * BOX_SIZE,
    );
    const x = (minX + maxX) / 2;
    const z = (minZ + maxZ) / 2;
    return { x, z, deltaX: maxX - minX, deltaZ: maxZ - minZ };
  }

  /** Middle and size of a tile in the picture, in pixels. */
  private tilePlace(patch: number) {
    const { x, z, deltaX, deltaZ } = this.boxOf(patch);
    const { position, fov } = this.camera.three;
    const far = Math.hypot(position.x - x, position.y, position.z - z);
    const scale = this.height / (2 * Math.tan((fov * Math.PI) / 360) * far);
    const { yaw, pitch } = this.pose;
    const cos = Math.abs(Math.cos(yaw));
    const sin = Math.abs(Math.sin(yaw));
    // turned by an eighth, the box is wide but the tile in it is not
    const width = Math.min(
      deltaX * cos + deltaZ * sin,
      Math.max(deltaX, deltaZ),
    );
    const depth = Math.min(
      deltaX * sin + deltaZ * cos,
      Math.max(deltaX, deltaZ),
    );
    const flat = Math.sin((pitch * Math.PI) / 180);
    return {
      ...this.pixelsOf(x, z),
      width: width * scale,
      height: depth * scale * flat,
    };
  }

  /** The biggest donation always has a name, behind the field if need be. */
  private isPinned(id: number): boolean {
    const isMixed = this.plan?.view === "mixed";
    return isMixed && this.hasRoomForNames && id === this.bySize[0];
  }

  /** The part of a tile between the left and the right edge of the picture. */
  private shownPart(tile: ReturnType<FieldEngine["tilePlace"]>) {
    const left = Math.max(2, tile.x - tile.width / 2);
    const right = Math.min(this.width - 2, tile.x + tile.width / 2);
    if (right - left < PLATE_ROOM.width) return tile;
    return { ...tile, x: (left + right) / 2, width: right - left };
  }

  /** Looks for the biggest donation in each part of the picture. */
  private findTiles(now: number, isForced: boolean): void {
    if (!isForced && now - this.tilesTime < TILES_EVERY_MS) return;
    this.tilesTime = now;
    if (this.isFlying || this.isMessy || !this.plan || !this.content) {
      this.setTiles([]);
      return;
    }
    const { fields, perRow } = this.plan;
    const { patches } = this.content.set;
    const { fov, position } = this.camera.three;
    const [across, down] = this.simple ? NAME_PARTS_PHONE : NAME_PARTS;
    const shown = new Set(this.shownTiles);
    const found = new Map<number, number>();
    // the whole field stays free of flags
    const hasFlags = !this.isZoomedOut;
    // from how far a tile of one ball would still be big enough
    const smallest = hasFlags
      ? FLAG_TILE ** 2
      : PLATE_ROOM.width * PLATE_ROOM.height;
    const reach =
      (this.height / (2 * Math.tan((fov * Math.PI) / 360))) ** 2 *
      (BALL_AREA / smallest);
    const nearest = (this.pose.distance * 0.45) ** 2;
    for (const id of this.bySize) {
      const isFirst = this.isPinned(id);
      const { balls } = patches[id];
      // smaller tiles never have room, and most others are too far away
      if (!isFirst && balls * reach < nearest) break;
      const from = id * BOX_SIZE;
      const x = (this.boxes[from] + this.boxes[from + 2]) / 2;
      const z = (this.boxes[from + 1] + this.boxes[from + 3]) / 2;
      const far =
        (position.x - x) ** 2 + position.y ** 2 + (position.z - z) ** 2;
      if (!isFirst && balls * reach < far) continue;

      const tile = this.shownPart(this.tilePlace(id));
      const isOutside =
        tile.x < 24 ||
        tile.x > this.width - 24 ||
        tile.y < 20 ||
        tile.y > this.height - 20;
      if (isOutside) continue;
      if (!isFirst && !hasRoom(tile)) {
        const isTiny = tile.width < FLAG_TILE || tile.height < FLAG_TILE;
        if (!hasFlags || isTiny) continue;
        // no room for a flag above the tile
        if (tile.y < PLATE_HEIGHT + PLATE_LINE + FLAG_POLE + 4) continue;
      }
      const part =
        Math.floor((tile.y / this.height) * down) * across +
        Math.floor((tile.x / this.width) * across);
      // a name stays where it is while the camera moves
      const other = found.get(part);
      if (other !== undefined && (shown.has(other) || !shown.has(id))) continue;
      // a tile that is cut in two has its middle on another one
      const field = fieldAtPoint(fields, perRow, x, z);
      if (field < 0 || this.patchIn(field, x, z) !== id) continue;
      found.set(part, id);
    }
    this.setTiles([...found.values()]);
  }

  private setTiles(patches: number[]): void {
    const isSame =
      patches.length === this.shownTiles.length &&
      patches.every((patch, i) => patch === this.shownTiles[i]);
    if (isSame) return;
    this.shownTiles = patches;
    this.events.onTiles(patches);
  }

  private showTotal(): void {
    if (!this.totalElement || !this.content) return;
    // the full sum also shows before the balls fall
    let share = 1;
    if (this.isPouring && this.isArranging) {
      share = 0;
    } else if (this.isPouring && this.time < this.flightSeconds) {
      share = this.landed?.[Math.floor(this.time / TIME_STEP)] ?? 1;
    }
    const { set } = this.content;
    const total = set.sum * share;
    if (total === this.shownTotal) return;
    this.shownTotal = total;
    // no published donation does not mean that nobody gave money
    this.totalElement.textContent =
      set.balls > 0 ? this.formatTotal(total) : "–";
  }

  // ---- frames ----

  private wake(): void {
    this.refined = 0;
    if (this.frame || !this.visible || !this.started) return;
    this.lastFrame = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  }

  private readonly tick = (now: number): void => {
    this.frame = 0;
    if (!this.renderer || !this.visible) return;
    const elapsed = Math.max(0, now - this.lastFrame) / 1000;
    const seconds = Math.min(0.05, elapsed);
    this.lastFrame = now;

    const isMoving = this.advance(seconds);
    this.camera.look(this.pose);
    const scene = this.scene();
    if (isMoving) {
      this.adaptTo(elapsed);
      this.refined = 0;
      this.renderer.draw(scene, this.samples);
    } else if (this.refined === 0) {
      this.renderer.draw(scene, this.samples);
      this.refined = this.samples;
    } else {
      this.refined = this.renderer.refine(
        scene,
        this.simple || this.isSlow ? 1 : 3,
      );
    }
    this.findTiles(now, !isMoving && this.refined <= this.samples);
    this.placeLabels();
    this.gizmo?.(this.pose.yaw, this.pose.pitch);
    this.showTotal();
    if (isMoving || this.refined < this.fineSamples) {
      this.frame = requestAnimationFrame(this.tick);
    }
  };

  /** Moves time, balls and camera. Returns whether anything still moves. */
  private advance(seconds: number): boolean {
    let isMoving = false;
    if (this.isArranging) return true;
    if (this.time < this.flightSeconds) {
      this.time += seconds;
      isMoving = true;
    } else if (this.foot || !this.isResting) {
      isMoving = true;
      this.stepTime += seconds;
      if (!this.isStepping) {
        const { spare } = this;
        this.spare = null;
        this.isStepping = true;
        this.send(
          {
            type: "step",
            run: this.run,
            seconds: this.stepTime,
            foot: this.foot,
            buffer: spare,
          },
          spare ? [spare.buffer] : [],
        );
        this.stepTime = 0;
      }
    }
    return this.moveCamera(seconds) || isMoving;
  }

  private moveCamera(seconds: number): boolean {
    const { flight, goal, pose } = this;
    if (flight) {
      flight.time += seconds;
      const t = Math.min(1, flight.time / flight.seconds);
      this.pose = mixPoses(flight.from, goal, easeInOut(t));
      if (t === 1) this.flight = null;
      return true;
    }
    const distance = Math.hypot(goal.x - pose.x, goal.z - pose.z);
    const isThere =
      distance < goal.distance * 0.0004 &&
      Math.abs(goal.distance / pose.distance - 1) < 0.0005 &&
      Math.abs(goal.yaw - pose.yaw) < 0.0005 &&
      Math.abs(goal.pitch - pose.pitch) < 0.03;
    if (isThere) {
      this.pose = goal;
      return false;
    }
    this.pose = mixPoses(pose, goal, 1 - Math.exp(-seconds * 11));
    return true;
  }

  /** Fewer sub-frames, then fewer pixels, when the device cannot keep up. */
  private adaptTo(elapsed: number): void {
    if (++this.movingFrames <= FIRST_FRAMES) return;
    // one long pause alone can also be a page in the background
    this.stuckFrames = elapsed > STUCK_FRAME ? this.stuckFrames + 1 : 0;
    const isStuck = this.stuckFrames > 1;
    if (elapsed > STUCK_FRAME && !isStuck) return;
    this.slowFrames =
      elapsed > SLOW_FRAME
        ? this.slowFrames + 1
        : Math.max(0, this.slowFrames - 0.5);
    if (this.slowFrames < 14 && !isStuck) return;
    this.slowFrames = 0;
    this.stuckFrames = 0;
    if (this.samples > 1) {
      this.samples = isStuck ? 1 : this.samples - 1;
      if (!isStuck) return;
    }
    if (this.sharpness === SHARPNESS.length - 1) return;
    this.sharpness++;
    this.resizeRenderer();
  }

  private scene(): FieldScene {
    const { pose, plan } = this;
    const { x, z, distance } = pose;
    let radius = distance * 0.62;
    const center = new Vector3(x, 0, z);
    if (plan) {
      const { shown } = plan;
      const whole =
        Math.hypot(shown.maxX - shown.minX, shown.maxZ - shown.minZ) / 2 + 4;
      if (whole < radius) {
        radius = whole;
        center.set(
          (shown.minX + shown.maxX) / 2,
          0,
          (shown.minZ + shown.maxZ) / 2,
        );
      }
    }
    return {
      camera: this.camera.three,
      shadowCenter: center,
      shadowRadius: radius,
      time: this.time,
    };
  }

  /** A finished picture of the field, with the places of the names. */
  capture(scale: number): {
    canvas: HTMLCanvasElement;
    width: number;
    height: number;
    labels: readonly PlacedLabel[];
    /** The ends of the line between the halves, in pixels. */
    half: readonly { x: number; y: number }[] | null;
    /** Above this height (pixels) there is only sky. */
    top: number;
  } | null {
    const { renderer, width, height } = this;
    if (!renderer || width === 0) return null;
    renderer.resize(width, height, scale);
    this.pose = this.goal;
    this.flight = null;
    this.camera.look(this.pose);
    const scene = this.scene();
    renderer.draw(scene, 1);
    renderer.refine(scene, this.fineSamples - 1);
    const canvas = document.createElement("canvas");
    canvas.width = renderer.canvas.width;
    canvas.height = renderer.canvas.height;
    canvas.getContext("2d")?.drawImage(renderer.canvas, 0, 0);
    this.resizeRenderer();
    this.wake();
    this.placeLabels();
    const half = this.isMessy ? null : this.plan?.half;
    const heights = this.placed.map(({ y }) => y - 20);
    if (this.plan) {
      const { shown, region } = this.plan;
      const tall = region.isAtGoal ? GOAL_HEIGHT + 0.3 : 0;
      for (const x of [shown.minX, shown.maxX]) {
        for (const z of [shown.minZ, shown.maxZ]) {
          heights.push(this.toPixels(this.camera.project(x, tall, z)).y);
        }
      }
    }
    return {
      top: Math.max(0, Math.min(...heights)),
      canvas,
      width,
      height,
      labels: this.placed,
      half:
        (half &&
          this.camera
            .projectLine(half.from, half.to)
            ?.map((end) => this.toPixels(end))) ||
        null,
    };
  }
}
