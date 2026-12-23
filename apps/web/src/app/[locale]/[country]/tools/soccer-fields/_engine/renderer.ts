import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  CustomBlending,
  DoubleSide,
  DataArrayTexture,
  DataTexture,
  DepthTexture,
  DynamicDrawUsage,
  FloatType,
  GLSL3,
  HalfFloatType,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  InstancedInterleavedBuffer,
  InterleavedBufferAttribute,
  type IUniform,
  LessEqualCompare,
  LinearFilter,
  LinearSRGBColorSpace,
  Matrix4,
  Mesh,
  NearestFilter,
  NoBlending,
  OneFactor,
  OneMinusSrcAlphaFactor,
  OrthographicCamera,
  type PerspectiveCamera,
  PlaneGeometry,
  RawShaderMaterial,
  RedIntegerFormat,
  RGBAFormat,
  Scene,
  SrcAlphaFactor,
  SRGBColorSpace,
  UnsignedByteType,
  UnsignedIntType,
  Vector2,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget,
  ZeroFactor,
} from "three";

import type { FieldPlan } from "./layout";

import {
  BALLS_PER_FIELD,
  COLUMNS,
  FIELD,
  GOAL_DEPTH,
  GOAL_HEIGHT,
  ROWS,
} from "../measure";
import { FLIGHT_SIZE, type Flights, POSE_SIZE, TIME_STEP } from "./messages";
import {
  averageFragment,
  ballFragment,
  fieldFragment,
  fieldVertex,
  flightShadowVertex,
  flightVertex,
  goalFragment,
  goalShadowVertex,
  goalVertex,
  gradeFragment,
  groundFragment,
  groundVertex,
  looseShadowVertex,
  looseVertex,
  netFragment,
  PATCH_TEXTURE_WIDTH,
  personFragment,
  personShadowFragment,
  personShadowVertex,
  personVertex,
  screenVertex,
  shadowFragment,
} from "./shaders";

export interface FieldTheme {
  stage: string;
  turf: string;
  line: string;
  /** Color of balls that are not in focus. */
  pale: string;
  shade: string;
  dark: boolean;
}

/** What changes from frame to frame besides the balls. */
export interface FieldScene {
  camera: PerspectiveCamera;
  /** Middle and radius of the ground that gets shadows of loose balls. */
  shadowCenter: Vector3;
  shadowRadius: number;
  /** Seconds since the balls started to move. */
  time: number;
}

const SUN = new Vector3(-0.52, 1, -0.4).normalize();
const SUN_SPREAD = 0.07;
const DONE = 256;

/** Low-discrepancy points (R2 sequence), the same for every picture. */
const r2 = (index: number, offset: number): [number, number] => [
  (0.5 + offset + index * 0.7548776662466927) % 1,
  (0.5 + offset * 1.7 + index * 0.5698402909980532) % 1,
];

const createMaterial = (
  vertexShader: string,
  fragmentShader: string,
  uniforms: Record<string, IUniform>,
) =>
  new RawShaderMaterial({
    glslVersion: GLSL3,
    vertexShader,
    fragmentShader,
    uniforms,
  });

const createPass = (
  fragmentShader: string,
  uniforms: Record<string, IUniform>,
) => {
  const material = createMaterial(screenVertex, fragmentShader, uniforms);
  material.depthTest = false;
  material.depthWrite = false;
  material.blending = NoBlending;
  return material;
};

const createCells = (data: Uint32Array<ArrayBuffer>): DataArrayTexture => {
  const layers = data.length / BALLS_PER_FIELD;
  const texture = new DataArrayTexture(data, COLUMNS, ROWS, layers);
  texture.format = RedIntegerFormat;
  texture.type = UnsignedIntType;
  texture.internalFormat = "R32UI";
  texture.minFilter = NearestFilter;
  texture.magFilter = NearestFilter;
  texture.unpackAlignment = 4;
  texture.needsUpdate = true;
  return texture;
};

const POST = 0.12;

const createSolid = (parts: readonly BufferGeometry[]) => {
  const geometry = new InstancedBufferGeometry();
  for (const name of ["position", "normal"]) {
    const numbers = parts.flatMap((part) =>
      Array.from(
        (part.index ? part.toNonIndexed() : part).getAttribute(name).array,
      ),
    );
    geometry.setAttribute(
      name,
      new BufferAttribute(Float32Array.from(numbers), 3),
    );
  }
  geometry.instanceCount = 0;
  return geometry;
};

/** A goal whose line runs through the origin: the frame, and the net. */
const createGoal = () => {
  const half = FIELD.goalWidth / 2 + POST / 2;
  const width = half * 2 + POST;
  const thin = POST * 0.4;
  const slope = Math.hypot(GOAL_DEPTH, GOAL_HEIGHT);
  const tilt = -Math.atan2(GOAL_DEPTH, GOAL_HEIGHT);
  const sides = [-half, half];
  const frame = [
    new BoxGeometry(POST, POST, width).translate(0, GOAL_HEIGHT + POST / 2, 0),
    new BoxGeometry(thin, thin, width).translate(-GOAL_DEPTH, thin / 2, 0),
    ...sides.flatMap((z) => [
      new BoxGeometry(POST, GOAL_HEIGHT, POST).translate(0, GOAL_HEIGHT / 2, z),
      new BoxGeometry(GOAL_DEPTH, thin, thin).translate(
        -GOAL_DEPTH / 2,
        thin / 2,
        z,
      ),
      new BoxGeometry(thin, slope, thin)
        .rotateZ(tilt)
        .translate(-GOAL_DEPTH / 2, GOAL_HEIGHT / 2, z),
    ]),
  ];
  const triangle = new BufferGeometry();
  triangle.setAttribute(
    "position",
    new BufferAttribute(
      new Float32Array([0, 0, 0, 0, GOAL_HEIGHT, 0, -GOAL_DEPTH, 0, 0]),
      3,
    ),
  );
  triangle.setAttribute(
    "normal",
    new BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]), 3),
  );
  const net = [
    new PlaneGeometry(width, slope)
      .rotateY(Math.PI / 2)
      .rotateZ(tilt)
      .translate(-GOAL_DEPTH / 2, GOAL_HEIGHT / 2, 0),
    ...sides.map((z) => triangle.clone().translate(0, 0, z)),
  ];
  return { frame: createSolid(frame), net: createSolid(net) };
};

const EMPTY_CELLS = () => createCells(new Uint32Array(BALLS_PER_FIELD));

const createSquare = () => {
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute(
    "position",
    new BufferAttribute(
      new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]),
      3,
    ),
  );
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.instanceCount = 0;
  return geometry;
};

/** Balls away from their slots: one set of squares, drawn for eye and sun. */
class BallCloud {
  readonly ball: Mesh<InstancedBufferGeometry, RawShaderMaterial>;
  readonly shadow: Mesh<InstancedBufferGeometry, RawShaderMaterial>;
  private data: InstancedInterleavedBuffer | null = null;
  private geometry = createSquare();

  constructor(
    ball: RawShaderMaterial,
    shadow: RawShaderMaterial,
    private readonly size: number,
    private readonly attributes: readonly [string, number, number][],
  ) {
    this.ball = new Mesh(this.geometry, ball);
    this.shadow = new Mesh(this.geometry, shadow);
    this.ball.frustumCulled = false;
    this.shadow.frustumCulled = false;
  }

  get count(): number {
    return this.geometry.instanceCount;
  }

  set(numbers: Float32Array<ArrayBuffer>, count: number): void {
    const { size } = this;
    if (!this.data || this.data.array.length < count * size) {
      const room = Math.max(256, Math.ceil(count * 1.5)) * size;
      this.geometry.dispose();
      this.geometry = createSquare();
      this.data = new InstancedInterleavedBuffer(new Float32Array(room), size);
      this.data.setUsage(DynamicDrawUsage);
      for (const [name, items, offset] of this.attributes) {
        this.geometry.setAttribute(
          name,
          new InterleavedBufferAttribute(this.data, items, offset),
        );
      }
      this.ball.geometry = this.geometry;
      this.shadow.geometry = this.geometry;
    }
    if (count > 0) {
      this.data.array.set(numbers.subarray(0, count * size));
      this.data.clearUpdateRanges();
      this.data.addUpdateRange(0, count * size);
      this.data.needsUpdate = true;
    }
    this.geometry.instanceCount = count;
  }

  dispose(): void {
    this.geometry.dispose();
  }
}

/** The names of the software renderers of Chrome, Linux, and Windows. */
const SOFTWARE_RENDERER = /swiftshader|llvmpipe|softpipe|basic render/i;

/** Draws the fields. Knows nothing about donations, only slots and colors. */
export class FieldRenderer {
  readonly canvas: HTMLCanvasElement;
  private readonly gl: WebGLRenderer;
  private readonly frame: WebGLRenderTarget;
  private readonly average: WebGLRenderTarget;
  private readonly sunShadow: WebGLRenderTarget;
  private readonly sunCamera = new OrthographicCamera();
  private readonly screenCamera = new OrthographicCamera();
  private readonly scene = new Scene();
  private readonly casters = new Scene();
  private readonly screen = new Scene();
  private readonly quad: Mesh<PlaneGeometry, RawShaderMaterial>;
  private readonly averagePass: RawShaderMaterial;
  private readonly gradePass: RawShaderMaterial;
  private readonly fields: Mesh<InstancedBufferGeometry, RawShaderMaterial>;
  private readonly goals: readonly InstancedBufferGeometry[];
  private readonly loose: BallCloud;
  private readonly flights: BallCloud;
  private cells: DataArrayTexture = EMPTY_CELLS();
  private leaving: DataArrayTexture | null = null;
  private patches: DataTexture | null = null;
  private endOfFlights = 0;
  /** Sub-frames in the current average. */
  private count = 0;

  private readonly shared = {
    uView: { value: new Matrix4() },
    uProjection: { value: new Matrix4() },
    uCameraPos: { value: new Vector3() },
    uPixel: { value: 0.001 },
    uSun: { value: new Vector3() },
    uSunMatrix: { value: new Matrix4() },
    uSunMap: { value: null as DepthTexture | null },
    uSunBlur: { value: 0.001 },
    uSunTurn: { value: 0 },
    uTexel: { value: 0 },
    uPatches: { value: null as DataTexture | null },
    uHover: { value: 0xffffffff },
    uTurf: { value: new Color() },
    uLine: { value: new Color() },
    uStage: { value: new Color() },
    uPale: { value: new Color() },
    uShade: { value: new Color() },
    uDark: { value: 0 },
    uCells: { value: this.cells },
    uLeaving: { value: this.cells },
    uHasLeaving: { value: false },
    uMoment: { value: 0 },
    uPour: { value: 1 },
    uFirstField: { value: new Vector2(-FIELD.length / 2, -FIELD.width / 2) },
    uPerRow: { value: 1 },
    uFieldCount: { value: 1 },
    uPerson: { value: new Vector2() },
  };

  private constructor(gl: WebGLRenderer, simple: boolean) {
    this.gl = gl;
    this.canvas = gl.domElement;
    gl.autoClear = false;
    // the shaders encode colors themselves
    gl.outputColorSpace = LinearSRGBColorSpace;

    const target = (depthBuffer: boolean) =>
      new WebGLRenderTarget(1, 1, {
        type: HalfFloatType,
        format: RGBAFormat,
        minFilter: LinearFilter,
        magFilter: LinearFilter,
        depthBuffer,
      });
    this.frame = target(true);
    this.average = target(false);
    const size = simple ? 1024 : 2048;
    const depthTexture = new DepthTexture(size, size, FloatType);
    depthTexture.compareFunction = LessEqualCompare;
    depthTexture.minFilter = LinearFilter;
    depthTexture.magFilter = LinearFilter;
    this.sunShadow = new WebGLRenderTarget(size, size, { depthTexture });
    this.shared.uSunMap.value = depthTexture;

    const ground = new Mesh(
      new PlaneGeometry(6000, 6000)
        .rotateX(-Math.PI / 2)
        .translate(0, -0.003, 0),
      createMaterial(groundVertex, groundFragment, this.shared),
    );
    ground.renderOrder = 2;
    const box = new BoxGeometry(1, 1, 1).translate(0.5, 0.5, 0.5);
    const boxes = new InstancedBufferGeometry();
    boxes.setIndex(box.index);
    boxes.setAttribute("position", box.getAttribute("position"));
    boxes.instanceCount = 0;
    this.fields = new Mesh(
      boxes,
      createMaterial(fieldVertex, fieldFragment, this.shared),
    );
    this.fields.renderOrder = 1;
    const goal = createGoal();
    this.goals = [goal.frame, goal.net];
    const goals = new Mesh(
      goal.frame,
      createMaterial(goalVertex, goalFragment, this.shared),
    );
    const net = createMaterial(goalVertex, netFragment, this.shared);
    net.transparent = true;
    net.depthWrite = false;
    net.side = DoubleSide;
    const nets = new Mesh(goal.net, net);
    const goalShadows = new Mesh(
      goal.frame,
      createMaterial(goalShadowVertex, shadowFragment, this.shared),
    );
    const person = new Mesh(
      box,
      createMaterial(personVertex, personFragment, this.shared),
    );
    const personShadow = new Mesh(
      box,
      createMaterial(personShadowVertex, personShadowFragment, this.shared),
    );
    for (const mesh of [
      ground,
      this.fields,
      goals,
      nets,
      goalShadows,
      person,
      personShadow,
    ]) {
      mesh.frustumCulled = false;
    }

    this.loose = new BallCloud(
      createMaterial(looseVertex, ballFragment, this.shared),
      createMaterial(looseShadowVertex, shadowFragment, this.shared),
      POSE_SIZE,
      [
        ["iPosition", 3, 0],
        ["iTurn", 4, 3],
        ["iPatch", 1, 7],
      ],
    );
    this.flights = new BallCloud(
      createMaterial(flightVertex, ballFragment, this.shared),
      createMaterial(flightShadowVertex, shadowFragment, this.shared),
      FLIGHT_SIZE,
      [
        ["iPosition", 3, 0],
        ["iTo", 3, 3],
        ["iTime", 4, 6],
      ],
    );
    this.scene.add(ground, this.fields, goals, nets, person);
    this.scene.add(this.loose.ball, this.flights.ball);
    this.casters.add(goalShadows, personShadow);
    this.casters.add(this.loose.shadow, this.flights.shadow);

    this.averagePass = createPass(averageFragment, {
      uFrame: { value: this.frame.texture },
      uWeight: { value: 1 },
    });
    this.averagePass.transparent = true;
    this.averagePass.blending = CustomBlending;
    this.averagePass.blendSrc = SrcAlphaFactor;
    this.averagePass.blendDst = OneMinusSrcAlphaFactor;
    this.averagePass.blendSrcAlpha = ZeroFactor;
    this.averagePass.blendDstAlpha = OneFactor;
    this.gradePass = createPass(gradeFragment, {
      uFrame: { value: this.average.texture },
      uResolution: { value: new Vector2(1, 1) },
    });
    this.quad = new Mesh(new PlaneGeometry(2, 2), this.averagePass);
    this.quad.frustumCulled = false;
    this.screen.add(this.quad);
  }

  /** Whether the processor has to draw, because there is no graphics card. */
  get isSoftware(): boolean {
    const gl = this.gl.getContext();
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const name = gl.getParameter(info?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER);
    return SOFTWARE_RENDERER.test(String(name));
  }

  /** `null` when the browser has no WebGL 2 or refuses it. */
  static create(simple: boolean): FieldRenderer | null {
    try {
      const gl = new WebGLRenderer({
        antialias: false,
        alpha: false,
        preserveDrawingBuffer: true,
        powerPreference: "high-performance",
      });
      if (!gl.getContext().getExtension("EXT_color_buffer_float")) {
        gl.dispose();
        return null;
      }
      return new FieldRenderer(gl, simple);
    } catch {
      return null;
    }
  }

  resize(width: number, height: number, pixelRatio: number): void {
    this.gl.setPixelRatio(pixelRatio);
    this.gl.setSize(width, height, false);
    const { x, y } = this.gl.getDrawingBufferSize(new Vector2());
    this.frame.setSize(x, y);
    this.average.setSize(x, y);
    this.gradePass.uniforms.uResolution.value.set(x, y);
    this.count = 0;
  }

  setTheme(theme: FieldTheme): void {
    const { shared } = this;
    shared.uStage.value.set(theme.stage);
    shared.uTurf.value.set(theme.turf);
    shared.uLine.value.set(theme.line);
    shared.uPale.value.set(theme.pale);
    shared.uShade.value.set(theme.shade);
    shared.uDark.value = theme.dark ? 1 : 0;
  }

  /** Four bytes per patch: color, and how much of it shows. */
  setPatches(looks: Uint8Array<ArrayBuffer>): void {
    if (this.patches?.image.data?.length === looks.length) {
      this.patches.image.data.set(looks);
      this.patches.needsUpdate = true;
      return;
    }
    this.patches?.dispose();
    const height = looks.length / 4 / PATCH_TEXTURE_WIDTH;
    this.patches = new DataTexture(
      looks.slice(),
      PATCH_TEXTURE_WIDTH,
      height,
      RGBAFormat,
      UnsignedByteType,
    );
    this.patches.colorSpace = SRGBColorSpace;
    this.patches.minFilter = NearestFilter;
    this.patches.magFilter = NearestFilter;
    this.patches.needsUpdate = true;
    this.shared.uPatches.value = this.patches;
  }

  setHover(patch: number): void {
    this.shared.uHover.value = patch < 0 ? 0xffffffff : patch;
  }

  /** Shows the fields without balls. */
  setGround({ fields, perRow, person }: FieldPlan): void {
    const { shared } = this;
    shared.uPerson.value.set(person.x, person.z);
    const goals = new Float32Array(fields.length * 6);
    fields.forEach(({ x, z }, i) => {
      const middle = z + FIELD.width / 2;
      goals.set([x, middle, 1, x + FIELD.length, middle, -1], i * 6);
    });
    for (const geometry of this.goals) {
      // a new size of the attribute needs new buffers
      geometry.dispose();
      geometry.setAttribute("iGoal", new InstancedBufferAttribute(goals, 3));
      geometry.instanceCount = goals.length / 3;
    }
    shared.uFirstField.value.set(fields[0].x, fields[0].z);
    shared.uPerRow.value = perRow;
    shared.uFieldCount.value = fields.length;
    this.fields.geometry.instanceCount = 0;
    this.flights.set(new Float32Array(0), 0);
    this.loose.set(new Float32Array(0), 0);
  }

  /** Shows a new plan and lets the balls fly to it. */
  setPlan(
    plan: FieldPlan,
    cells: Uint32Array<ArrayBuffer>,
    leaving: Uint32Array<ArrayBuffer> | null,
    flights: Flights,
    seconds: number,
  ): void {
    this.setGround(plan);
    const { shared } = this;
    const { fields } = plan;
    this.cells.dispose();
    this.leaving?.dispose();
    this.cells = createCells(cells);
    this.leaving = leaving && createCells(leaving);
    shared.uCells.value = this.cells;
    shared.uLeaving.value = this.leaving ?? this.cells;
    shared.uHasLeaving.value = leaving !== null;
    shared.uPour.value = leaving ? 0 : 1;
    this.endOfFlights = seconds;

    const places = new Float32Array(fields.length * 3);
    fields.forEach(({ x, z }, i) => places.set([x, z, i], i * 3));
    const { geometry } = this.fields;
    // a new size of the attribute needs new buffers
    geometry.dispose();
    geometry.setAttribute("iField", new InstancedBufferAttribute(places, 3));
    geometry.instanceCount = fields.length;
    this.flights.set(flights, flights.length / FLIGHT_SIZE);
  }

  setLoose(
    poses: Float32Array<ArrayBuffer>,
    count: number,
    emptied: Uint32Array,
  ): void {
    this.loose.set(poses, count);
    if (emptied.length === 0) return;
    const data = this.cells.image.data as Uint32Array;
    for (const slot of emptied) {
      data[slot] = 0;
      this.cells.addLayerUpdate(Math.floor(slot / BALLS_PER_FIELD));
    }
    this.cells.needsUpdate = true;
  }

  /** Draws a new picture out of `samples` sub-frames. */
  draw(scene: FieldScene, samples: number): void {
    this.count = 0;
    this.addSamples(scene, samples, false);
  }

  /** Makes the current picture better. Returns the number of sub-frames. */
  refine(scene: FieldScene, samples: number): number {
    this.addSamples(scene, samples, true);
    return this.count;
  }

  private addSamples(
    scene: FieldScene,
    samples: number,
    isFine: boolean,
  ): void {
    const { shared, gl } = this;
    const { camera, time } = scene;
    const isLanded = time >= this.endOfFlights;
    shared.uMoment.value = isLanded ? DONE : time / TIME_STEP;
    this.flights.ball.visible = !isLanded && this.flights.count > 0;
    this.flights.shadow.visible = this.flights.ball.visible;
    this.loose.ball.visible = this.loose.count > 0;
    this.loose.shadow.visible = this.loose.ball.visible;
    // moving pictures have few sub-frames, so each one has softer shadows
    const soft = 0.13 / (scene.shadowRadius * 2);
    shared.uSunBlur.value = isFine ? 0.0004 : Math.max(0.0009, soft);

    const { x: width, y: height } = gl.getDrawingBufferSize(new Vector2());
    shared.uPixel.value = (2 * Math.tan((camera.fov * Math.PI) / 360)) / height;
    shared.uCameraPos.value.copy(camera.position);
    shared.uView.value.copy(camera.matrixWorldInverse);
    const first = this.count;
    for (let i = first; i < first + samples; i++) {
      this.aimSun(scene, i);
      shared.uSunTurn.value = i * 5.588238;
      const [px, py] = i === 0 ? [0.5, 0.5] : r2(i, 0.13);
      const { elements } = shared.uProjection.value.copy(
        camera.projectionMatrix,
      );
      elements[8] += (2 * px - 1) / width;
      elements[9] += (2 * py - 1) / height;
      gl.setRenderTarget(this.frame);
      gl.clear(true, true, false);
      gl.render(this.scene, camera);
      this.averagePass.uniforms.uWeight.value = 1 / (i + 1);
      this.pass(this.averagePass, this.average);
    }
    this.count = first + samples;
    this.pass(this.gradePass, null);
  }

  private aimSun(
    { shadowCenter, shadowRadius }: FieldScene,
    index: number,
  ): void {
    const { shared, sunCamera } = this;
    const [u, v] = r2(index, 0.05);
    const radius = index === 0 ? 0 : Math.sqrt(u) * SUN_SPREAD;
    const sun = shared.uSun.value.copy(SUN);
    sun.x += radius * Math.cos(2 * Math.PI * v);
    sun.z += radius * Math.sin(2 * Math.PI * v);
    sun.normalize();
    const distance = shadowRadius * 2 + 60;
    sunCamera.left = -shadowRadius;
    sunCamera.right = shadowRadius;
    sunCamera.top = shadowRadius;
    sunCamera.bottom = -shadowRadius;
    sunCamera.near = 0;
    sunCamera.far = distance * 2;
    sunCamera.position.copy(shadowCenter).addScaledVector(sun, distance);
    sunCamera.up.set(0, 0, -1);
    sunCamera.lookAt(shadowCenter);
    sunCamera.updateMatrixWorld(true);
    sunCamera.updateProjectionMatrix();
    shared.uSunMatrix.value.multiplyMatrices(
      sunCamera.projectionMatrix,
      sunCamera.matrixWorldInverse,
    );
    shared.uTexel.value = (shadowRadius * 2) / this.sunShadow.width;
    this.gl.setRenderTarget(this.sunShadow);
    this.gl.clear(true, true, false);
    this.gl.render(this.casters, sunCamera);
  }

  private pass(
    material: RawShaderMaterial,
    target: WebGLRenderTarget | null,
  ): void {
    this.quad.material = material;
    this.gl.setRenderTarget(target);
    this.gl.render(this.screen, this.screenCamera);
  }

  dispose(): void {
    this.cells.dispose();
    this.leaving?.dispose();
    this.patches?.dispose();
    for (const geometry of this.goals) geometry.dispose();
    this.loose.dispose();
    this.flights.dispose();
    this.frame.dispose();
    this.average.dispose();
    this.sunShadow.dispose();
    this.gl.dispose();
    this.gl.forceContextLoss();
    this.canvas.remove();
  }
}
