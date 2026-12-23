import {
  BALL_RADIUS,
  BALLS_PER_FIELD,
  COLUMNS,
  FIELD,
  PITCH,
  ROW_PITCH,
  ROWS,
} from "../measure";
import { FIELD_GAP, TURF_MARGIN } from "./layout";
import { PATCH_MASK, SEAM_BIT, TIME_SHIFT, TIME_STEP } from "./messages";

const f = (value: number) => value.toFixed(6);

export const PATCH_TEXTURE_WIDTH = 1024;
/** The box around a field that the shader draws with all its balls. */
export const FIELD_MARGIN = 0.6;
/** How thick the turf is, in meters. */
const TURF_DEPTH = 0.7;
/** Mown stripes along the field; three of them fill a penalty area. */
const LANES = 19;

const HEADER = /* glsl */ `precision highp float;
precision highp int;
precision highp sampler2DShadow;
precision highp usampler2DArray;
`;

const SCREEN_VERTEX = /* glsl */ `${HEADER}
in vec3 position;
out vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

/** Light, shadows of loose balls, and the look of one ball. */
const LIGHT = /* glsl */ `
const float R = ${f(BALL_RADIUS)};
uniform mat4 uView;
uniform mat4 uProjection;
uniform vec3 uCameraPos;
/** Size of a pixel at a distance of 1. */
uniform float uPixel;
uniform vec3 uSun;
uniform mat4 uSunMatrix;
uniform sampler2DShadow uSunMap;
uniform float uSunBlur;
uniform float uSunTurn;
uniform sampler2D uPatches;
uniform uint uHover;
uniform vec3 uTurf;
uniform vec3 uLine;
uniform vec3 uStage;
uniform vec3 uPale;
uniform vec3 uShade;
uniform float uDark;

float depthOf(vec3 world) {
  vec4 clip = uProjection * uView * vec4(world, 1.0);
  return clip.z / clip.w * 0.5 + 0.5;
}

const vec2 TAPS[6] = vec2[6](vec2(0.2, 0.0), vec2(-0.3, 0.36), vec2(0.05, -0.6), vec2(0.5, 0.58), vec2(-0.88, -0.14), vec2(0.72, -0.66));

/** Fine, even noise: neighbors differ, and a few of them have the right mean. */
float grain(vec2 pixel) {
  return fract(52.9829189 * fract(dot(pixel, vec2(0.06711056, 0.00583715))));
}

/** 0 in the shadow of a loose ball. */
float sunlight(vec3 world) {
  vec4 at = uSunMatrix * vec4(world, 1.0);
  vec3 p = at.xyz * 0.5 + 0.5;
  if (any(lessThan(p.xy, vec2(0.002))) || any(greaterThan(p.xy, vec2(0.998)))) return 1.0;
  // turned differently in each pixel, so that no edges of the taps show
  float angle = grain(gl_FragCoord.xy + uSunTurn) * 6.2831853;
  mat2 turn = mat2(cos(angle), sin(angle), -sin(angle), cos(angle));
  float sum = 0.0;
  for (int i = 0; i < 6; i++) {
    sum += texture(uSunMap, vec3(p.xy + turn * TAPS[i] * uSunBlur, p.z));
  }
  return sum / 6.0;
}

vec4 lookOf(uint patchId) {
  int id = int(patchId);
  return texelFetch(uPatches, ivec2(id % ${PATCH_TEXTURE_WIDTH}, id / ${PATCH_TEXTURE_WIDTH}), 0);
}

/**
 * The color of a patch, pale when another one is in focus. The upper half of
 * the alpha is the strength of its seams.
 */
vec3 colorOf(uint patchId) {
  vec4 look = lookOf(patchId);
  vec3 color = mix(uPale, look.rgb, look.a < 0.5 ? look.a : 1.0);
  if (patchId == uHover) color = mix(color, vec3(1.0), 0.03);
  return color;
}

// The 12 pentagons and 20 hexagons of a classic ball
const vec3 PENTAGONS[6] = vec3[6](
  vec3(0.0, 0.5257, 0.8507), vec3(0.0, -0.5257, 0.8507),
  vec3(0.5257, 0.8507, 0.0), vec3(-0.5257, 0.8507, 0.0),
  vec3(0.8507, 0.0, 0.5257), vec3(-0.8507, 0.0, 0.5257)
);
const vec3 HEXAGONS[10] = vec3[10](
  vec3(0.5774, 0.5774, 0.5774), vec3(-0.5774, 0.5774, 0.5774),
  vec3(0.5774, -0.5774, 0.5774), vec3(0.5774, 0.5774, -0.5774),
  vec3(0.3568, 0.0, 0.9342), vec3(-0.3568, 0.0, 0.9342),
  vec3(0.0, 0.9342, 0.3568), vec3(0.0, 0.9342, -0.3568),
  vec3(0.9342, 0.3568, 0.0), vec3(0.9342, -0.3568, 0.0)
);

/** How far from its seams a piece starts to bend down. */
const float CUSHION = 0.14;

/**
 * Leather pieces: x is 1 on a pentagon, y is 1 on a seam. Each piece is a flat
 * cushion, and 'slope' points down to its seams.
 */
vec2 leather(vec3 m, float pixel, out vec3 slope) {
  // the closest pieces: their middle, and how close they are
  vec4 own = vec4(0.0);
  vec4 second = vec4(0.0);
  vec4 third = vec4(0.0);
  float isPentagon = 0.0;
  for (int i = 0; i < 16; i++) {
    vec4 piece = vec4(i < 6 ? PENTAGONS[i] : HEXAGONS[i - 6], 0.0);
    piece.w = dot(m, piece.xyz);
    // the other half of the ball has the same pieces
    if (piece.w < 0.0) piece = -piece;
    if (i < 6) piece.w *= 2.26728 / 2.32744;
    if (piece.w > own.w) {
      third = second;
      second = own;
      own = piece;
      isPentagon = i < 6 ? 1.0 : 0.0;
    } else if (piece.w > second.w) {
      third = second;
      second = piece;
    } else if (piece.w > third.w) {
      third = piece;
    }
  }
  // three pieces meet at a corner, and both seams together make it round
  vec2 bend = max(1.0 - (own.w - vec2(second.w, third.w)) / CUSHION, 0.0);
  bend *= bend;
  slope = (second.xyz - own.xyz) * bend.x + (third.xyz - own.xyz) * bend.y;
  // far away, the cushions are smaller than a pixel and would only flicker
  slope = (slope - m * dot(slope, m)) * 0.85 * (1.0 - smoothstep(0.012, 0.05, pixel));
  float edge = own.w - second.w;
  float wide = max(0.012, pixel * 0.7);
  return vec2(isPentagon, 1.0 - smoothstep(wide * 0.4, wide, edge));
}

vec3 rotate(vec4 q, vec3 v) {
  return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v);
}

/** The rotation of the ball in a slot. The physics compute the same. */
vec4 slotTurn(uint slot) {
  vec3 r;
  uint salts[3] = uint[3](0x1f123bb5u, 0x5f356495u, 0x32c2adb3u);
  for (int i = 0; i < 3; i++) {
    uint h = (slot ^ salts[i]) * 0x9e3779b1u;
    h = (h ^ (h >> 15)) * 0x85ebca77u;
    h ^= h >> 13;
    r[i] = float(h >> 8) / 16777216.0;
  }
  float b = r.y * 6.2831853;
  float c = r.z * 6.2831853;
  return vec4(sqrt(1.0 - r.x) * vec2(sin(b), cos(b)), sqrt(r.x) * vec2(sin(c), cos(c)));
}

/** 'open' is the share of the sky that this point sees. */
vec3 lit(vec3 color, vec3 n, float open, float sun) {
  float key = max(dot(n, uSun), 0.0) * sun;
  vec3 sky = mix(uShade, vec3(1.0), 0.35 + 0.65 * open) * (0.36 + 0.64 * open);
  float bounce = 0.10 * (1.0 - open);
  return color * (key * mix(1.02, 0.95, uDark) + sky * (0.62 + 0.12 * n.y) * mix(0.72, 0.5, uDark) + bounce);
}

/**
 * One ball. 'turn' is its rotation, 'pixel' the size of a pixel in ball radii.
 */
vec3 ballColor(vec3 color, vec3 n, vec4 turn, float pixel, vec3 view, float open, float sun) {
  float detail = 1.0 - smoothstep(0.045, 0.13, pixel);
  vec3 skin = n;
  if (detail > 0.0) {
    vec3 local = rotate(vec4(-turn.xyz, turn.w), n);
    vec3 slope;
    vec2 pieces = leather(local, pixel, slope);
    skin = normalize(n + rotate(turn, slope));
    float light = dot(color, vec3(0.2126, 0.7152, 0.0722));
    vec3 patchColor = light > 0.13 ? color * 0.42 : mix(color, vec3(1.0), 0.2);
    vec3 seam = light > 0.13 ? color * 0.5 : mix(color, vec3(1.0), 0.1);
    vec3 painted = mix(color, patchColor, pieces.x);
    painted = mix(painted, seam, pieces.y * (1.0 - pieces.x));
    color = mix(color, painted, detail);
  }
  vec3 result = lit(color, skin, open, sun);
  vec3 halfway = normalize(uSun - view);
  float gloss = max(dot(skin, halfway), 0.0);
  // a small lamp in a wide, soft one, and the sky in the flat rim
  float shine = (pow(gloss, 90.0) * 0.3 + pow(gloss, 14.0) * 0.09) * sun;
  float rim = pow(1.0 - max(dot(n, -view), 0.0), 4.0) * max(n.y + 0.25, 0.0) * open;
  shine += rim * mix(0.34, 0.12, uDark);
  return result + shine * (1.0 - smoothstep(0.3, 0.9, pixel));
}
`;

/** The ground with the lines of the field. */
const GROUND = /* glsl */ `
const vec2 FIELD_SIZE = vec2(${f(FIELD.length)}, ${f(FIELD.width)});

float boxLine(vec2 p, vec2 low, vec2 high) {
  vec2 d = abs(p - (low + high) * 0.5) - (high - low) * 0.5;
  return abs(length(max(d, 0.0)) + min(max(d.x, d.y), 0.0));
}

/** Distance to the nearest line of a field, for a point from its corner. */
float lineDistance(vec2 p) {
  // both halves are the same
  vec2 q = vec2(min(p.x, FIELD_SIZE.x - p.x), abs(p.y - FIELD_SIZE.y * 0.5));
  float side = FIELD_SIZE.y * 0.5;
  float d = boxLine(q, vec2(0.0, -side), vec2(FIELD_SIZE.x, side));
  if (q.y <= side) d = min(d, abs(p.x - FIELD_SIZE.x * 0.5));
  vec2 middle = vec2(p.x - FIELD_SIZE.x * 0.5, q.y);
  d = min(d, abs(length(middle) - ${f(FIELD.circle)}));
  d = min(d, max(length(middle) - 0.13, 0.0));
  d = min(d, boxLine(q, vec2(0.0, ${f(-FIELD.penaltyWidth / 2)}), vec2(${f(FIELD.penaltyDepth)}, ${f(FIELD.penaltyWidth / 2)})));
  d = min(d, boxLine(q, vec2(0.0, ${f(-FIELD.goalAreaWidth / 2)}), vec2(${f(FIELD.goalAreaDepth)}, ${f(FIELD.goalAreaWidth / 2)})));
  d = min(d, boxLine(q, vec2(-2.0, ${f(-FIELD.goalWidth / 2)}), vec2(0.0, ${f(FIELD.goalWidth / 2)})));
  vec2 mark = q - vec2(${f(FIELD.penaltyMark)}, 0.0);
  d = min(d, max(length(mark) - 0.13, 0.0));
  if (q.x > ${f(FIELD.penaltyDepth)}) d = min(d, abs(length(mark) - ${f(FIELD.circle)}));
  if (q.x > 0.0 && q.y < side) d = min(d, abs(length(q - vec2(0.0, side)) - ${f(FIELD.corner)}));
  return d;
}

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 t = p - i;
  t = t * t * (3.0 - 2.0 * t);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), t.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), t.x), t.y);
}

/** Distance to the edge of the turf, negative on it. */
float turfEdge(vec2 p) {
  vec2 outside = abs(p - FIELD_SIZE * 0.5) - FIELD_SIZE * 0.5 - ${f(TURF_MARGIN)} + 2.0;
  return length(max(outside, 0.0)) + min(max(outside.x, outside.y), 0.0) - 2.0;
}

/** Mown grass with the lines. 'pixel' is the size of a pixel in meters. */
vec3 turfColor(vec2 p, float pixel) {
  float halfLine = max(0.06, pixel * 0.55);
  float line = 1.0 - smoothstep(halfLine - pixel * 0.5, halfLine + pixel * 0.5, lineDistance(p));
  line *= min(1.0, 0.45 + 0.06 / halfLine);
  // the mower drove there and back
  float lane = p.x * ${f(LANES / FIELD.length)};
  float blur = max(pixel * ${f(LANES / FIELD.length)}, 0.004);
  float stripe = smoothstep(-blur, blur, abs(fract(lane * 0.5) - 0.5) - 0.25);
  vec3 grass = uTurf * mix(0.95, 1.025, stripe);
  // blades that lean with the mower, as long as they are bigger than a pixel
  float blades = 0.0;
  float tufts = 1.0 - smoothstep(0.03, 0.12, pixel);
  if (tufts > 0.0) {
    blades += (noise(p * vec2(9.0, 26.0)) - 0.5) * 0.10 * tufts;
    blades += (noise(p * vec2(38.0, 120.0) + 7.0) - 0.5) * 0.17 * (1.0 - smoothstep(0.004, 0.014, pixel));
  }
  grass *= 1.0 + blades;
  return mix(grass, uLine * (1.0 + blades * 0.5), line);
}

/** The point below the turf that a ray through its upper side gets to. */
vec2 belowTurf(vec2 p, vec3 ray) {
  return p + ray.xz / max(-ray.y, 0.05) * ${f(TURF_DEPTH)};
}

/** How much of its soft shadow a turf throws on a point below it. */
float turfShadow(vec2 below) {
  return 1.0 - smoothstep(-1.6, 2.2, turfEdge(below - vec2(0.9, 0.75)));
}

vec3 stageColor(float shadow) {
  return mix(uStage, uStage * mix(uShade, vec3(1.0), mix(0.72, 0.4, uDark)), shadow);
}

/** The turf is a slab with a side. 'around' is the shadow of other fields. */
vec3 groundColor(vec2 p, vec3 ray, float pixel, float around) {
  float edge = turfEdge(p);
  float turf = 1.0 - smoothstep(-0.7 * pixel, 0.7 * pixel, edge);
  if (turf > 0.999) return turfColor(p, pixel);
  vec2 below = belowTurf(p, ray);
  float side = 1.0 - smoothstep(-0.7 * pixel, 0.7 * pixel, turfEdge(below));
  vec3 color = stageColor(max(turfShadow(below), around));
  color = mix(color, uTurf * mix(0.62, 0.55, uDark), side);
  return mix(color, turf > 0.0 ? turfColor(p, pixel) : color, turf);
}

vec3 groundLight(vec3 color, float open, float sun) {
  float shade = mix(1.0, sun, 0.42) * mix(0.42, 1.0, open);
  return color * mix(uShade, vec3(1.0), shade);
}
`;

/** Everything about balls that lie in their slots. */
const SLOTS = /* glsl */ `
const float PITCH = ${f(PITCH)};
const float ROW_PITCH = ${f(ROW_PITCH)};
const int COLUMNS = ${COLUMNS};
const int ROWS = ${ROWS};
/** A flat ray over empty slots stops here and shows the ground. */
const int MAX_SLOTS = 64;
const vec2 INSET = vec2(${f((FIELD.length - (COLUMNS - 0.5) * PITCH) / 2)}, ${f((FIELD.width - (ROWS - 1) * ROW_PITCH) / 2)});
uniform usampler2DArray uCells;
uniform usampler2DArray uLeaving;
uniform bool uHasLeaving;
uniform float uMoment;

vec2 centerOf(ivec2 cell) {
  return INSET + vec2((float(cell.x) + float(cell.y & 1) * 0.5) * PITCH, float(cell.y) * ROW_PITCH);
}

ivec2 cellAt(vec2 p) {
  int row = int(floor((p.y - INSET.y) / ROW_PITCH));
  ivec2 best = ivec2(0);
  float nearest = 1e9;
  for (int r = row; r <= row + 1; r++) {
    ivec2 cell = ivec2(int(floor((p.x - INSET.x) / PITCH - float(r & 1) * 0.5 + 0.5)), r);
    vec2 away = p - centerOf(cell);
    float d = dot(away, away);
    if (d < nearest) { nearest = d; best = cell; }
  }
  return best;
}

/** The patch plus one of the ball in a slot, or 0. */
uint patchIn(ivec2 cell, int layer) {
  if (cell.x < 0 || cell.y < 0 || cell.x >= COLUMNS || cell.y >= ROWS) return 0u;
  uint value = texelFetch(uCells, ivec3(cell, layer), 0).r;
  uint id = value & ${PATCH_MASK}u;
  if (id != 0u && float(value >> ${TIME_SHIFT}) <= uMoment) return id;
  if (!uHasLeaving) return 0u;
  value = texelFetch(uLeaving, ivec3(cell, layer), 0).r;
  id = value & ${PATCH_MASK}u;
  return id != 0u && float(value >> ${TIME_SHIFT}) > uMoment ? id : 0u;
}

/** Darker where a tile ends at another one of the same party. */
float seamIn(ivec2 cell, int layer, uint patchId) {
  // pale tiles stay in the background, and small ones have a faint seam
  float strength = lookOf(patchId).a * 2.0 - 1.0;
  if (strength <= 0.0) return 1.0;
  bool isSeam = (texelFetch(uCells, ivec3(cell, layer), 0).r & ${SEAM_BIT}u) != 0u;
  return isSeam ? 1.0 - strength * mix(0.3, 0.42, uDark) : 1.0;
}

ivec2 neighbor(ivec2 cell, int i);

/** A white line around the tile under the pointer. Its own color stays. */
vec3 outlined(vec3 color, vec2 p, ivec2 cell, int layer, float pixel) {
  uint id = patchIn(cell, layer);
  if (id != uHover + 1u) return color;
  vec2 middle = centerOf(cell);
  float edge = 1e9;
  for (int i = 0; i < 6; i++) {
    ivec2 next = neighbor(cell, i);
    if (patchIn(next, layer) == id) continue;
    edge = min(edge, PITCH * 0.5 - dot(p - middle, normalize(centerOf(next) - middle)));
  }
  float line = max(R * 0.4, pixel * 1.6);
  return mix(color, vec3(1.0), 0.94 * (1.0 - smoothstep(line - pixel * 0.5, line + pixel * 0.5, edge)));
}

/** The directions to the six neighbors of a slot. */
const vec2 SIDES[6] = vec2[6](
  vec2(1.0, 0.0), vec2(-1.0, 0.0),
  vec2(-0.5, 0.866025), vec2(0.5, 0.866025),
  vec2(-0.5, -0.866025), vec2(0.5, -0.866025)
);

/** The slot in the direction 'SIDES[i]'. */
ivec2 neighbor(ivec2 cell, int i) {
  int odd = cell.y & 1;
  if (i == 0) return cell + ivec2(1, 0);
  if (i == 1) return cell + ivec2(-1, 0);
  if (i == 2) return cell + ivec2(odd - 1, 1);
  if (i == 3) return cell + ivec2(odd, 1);
  if (i == 4) return cell + ivec2(odd - 1, -1);
  return cell + ivec2(odd, -1);
}

/** Takes away the light that a ball at 'center' keeps from a point. */
void blockLight(vec3 at, vec3 n, vec3 center, inout float open, inout float sun) {
  vec3 to = center - at;
  float square = dot(to, to);
  open -= max(dot(n, to), 0.0) / sqrt(square) * (R * R / square) * 0.62;
  float along = dot(to, uSun);
  if (along <= 0.0) return;
  float gap = sqrt(max(square - along * along, 0.0)) - R;
  sun *= smoothstep(-0.16, 0.16, gap / max(along, 0.05));
}
`;

export const screenVertex = SCREEN_VERTEX;

export const fieldVertex = /* glsl */ `${HEADER}
in vec3 position;
in vec3 iField;
uniform mat4 uView;
uniform mat4 uProjection;
out vec3 vWorld;
flat out vec3 vField;
void main() {
  vec3 low = vec3(iField.x, 0.0, iField.y) - vec3(${f(FIELD_MARGIN)}, 0.0, ${f(FIELD_MARGIN)});
  vec3 size = vec3(${f(FIELD.length + FIELD_MARGIN * 2)}, ${f(BALL_RADIUS * 2)}, ${f(FIELD.width + FIELD_MARGIN * 2)});
  vWorld = low + position * size;
  vField = iField;
  gl_Position = uProjection * uView * vec4(vWorld, 1.0);
}
`;

/**
 * Finds the balls of a field for each pixel. The cost depends on the pixels
 * and not on the balls, so a field can lie full of them.
 */
export const fieldFragment = /* glsl */ `${HEADER}
in vec3 vWorld;
flat in vec3 vField;
out vec4 outColor;
${LIGHT}
${GROUND}
${SLOTS}
void main() {
  int layer = int(vField.z);
  vec3 corner = vec3(vField.x, 0.0, vField.y);
  vec3 eye = uCameraPos - corner;
  vec3 entry = vWorld - corner;
  vec3 ray = normalize(entry - eye);
  float start = dot(entry - eye, ray);
  // size of a pixel on the ground, in balls
  float pixel = start * uPixel;
  float wide = pixel / sqrt(max(-ray.y, 0.15));
  float detail = 1.0 - smoothstep(0.22, 0.6, wide / PITCH);

  float hit = 1e9;
  ivec2 hitCell = ivec2(-9);
  uint hitPatch = 0u;
  vec3 hitNormal = vec3(0.0, 1.0, 0.0);
  if (detail > 0.0) {
    // From slot to slot along the ray. Each ball fills its own slot only, so
    // the first ball on the way is the closest one.
    float t = max((R * 2.0 - eye.y) / ray.y, start);
    float end = -eye.y / ray.y;
    ivec2 cell = cellAt(eye.xz + ray.xz * t);
    for (int i = 0; i < MAX_SLOTS && t < end; i++) {
      vec2 middle = centerOf(cell);
      uint id = patchIn(cell, layer);
      if (id != 0u) {
        vec3 to = vec3(middle.x, R, middle.y) - eye;
        float along = dot(to, ray);
        // the squares of long distances would be too coarse for a small ball
        vec3 aside = to - ray * along;
        float inside = R * R - dot(aside, aside);
        if (inside >= 0.0) {
          float reach = sqrt(inside);
          hit = along - reach;
          hitCell = cell;
          hitPatch = id;
          hitNormal = -(aside + ray * reach) / R;
          break;
        }
      }
      vec2 from = eye.xz + ray.xz * t - middle;
      float leave = 1e9;
      int side = 0;
      for (int k = 0; k < 6; k++) {
        float speed = dot(ray.xz, SIDES[k]);
        if (speed < 1e-5) continue;
        float way = (PITCH * 0.5 - dot(from, SIDES[k])) / speed;
        if (way < leave) { leave = way; side = k; }
      }
      t += max(leave, 0.0);
      cell = neighbor(cell, side);
    }
  }

  vec3 near = vec3(0.0);
  vec3 at;
  if (hit < 1e8) {
    vec2 middle = centerOf(hitCell);
    vec3 n = hitNormal;
    at = vec3(middle.x, R, middle.y) + n * R;
    float open = 1.0;
    float sun = 1.0;
    for (int i = 0; i < 6; i++) {
      ivec2 next = neighbor(hitCell, i);
      if (patchIn(next, layer) == 0u) continue;
      vec2 other = centerOf(next);
      blockLight(at, n, vec3(other.x, R, other.y), open, sun);
    }
    open *= 0.62 + 0.38 * smoothstep(-0.7, 0.5, n.y);
    sun *= sunlight(at + corner + n * 0.01);
    uint slot = uint(layer * ${BALLS_PER_FIELD} + hitCell.y * COLUMNS + hitCell.x);
    vec3 color = colorOf(hitPatch - 1u) * seamIn(hitCell, layer, hitPatch - 1u);
    color = outlined(color, at.xz, hitCell, layer, pixel);
    near = ballColor(color, n, slotTurn(slot), pixel / R, ray, clamp(open, 0.0, 1.0), sun);
  } else {
    at = eye + ray * max(-eye.y / ray.y, start);
    if (detail > 0.0) {
      float open = 1.0;
      float sun = 1.0;
      ivec2 cell = cellAt(at.xz);
      for (int i = -1; i < 6; i++) {
        ivec2 next = i < 0 ? cell : neighbor(cell, i);
        if (patchIn(next, layer) == 0u) continue;
        vec2 other = centerOf(next);
        blockLight(at, vec3(0.0, 1.0, 0.0), vec3(other.x, R, other.y), open, sun);
      }
      sun *= sunlight(at + corner);
      near = groundLight(groundColor(at.xz, ray, wide, 0.0), clamp(open, 0.0, 1.0), sun);
    }
  }

  vec3 color = near;
  if (detail < 1.0) {
    // Balls smaller than a pixel become an even color
    vec3 top = eye + ray * max((R * 1.5 - eye.y) / ray.y, start);
    ivec2 cell = cellAt(top.xz);
    uint id = patchIn(cell, layer);
    vec3 far;
    if (id != 0u) {
      vec3 own = colorOf(id - 1u) * seamIn(cell, layer, id - 1u);
      own = outlined(own, top.xz, cell, layer, wide);
      far = lit(own, normalize(vec3(0.0, 1.0, 0.0) - ray * 0.35), 0.62, 0.8 * sunlight(top + corner));
      if (detail == 0.0) at = top;
    } else {
      far = groundLight(groundColor(at.xz, ray, wide, 0.0), 1.0, sunlight(at + corner));
    }
    color = mix(far, near, detail);
  }
  outColor = vec4(color, 1.0);
  gl_FragDepth = depthOf(at + corner);
}
`;

export const groundVertex = /* glsl */ `${HEADER}
in vec3 position;
uniform mat4 uView;
uniform mat4 uProjection;
out vec3 vWorld;
void main() {
  vWorld = position;
  gl_Position = uProjection * uView * vec4(position, 1.0);
}
`;

export const groundFragment = /* glsl */ `${HEADER}
in vec3 vWorld;
uniform vec2 uFirstField;
uniform int uPerRow;
uniform int uFieldCount;
out vec4 outColor;
${LIGHT}
${GROUND}
void main() {
  vec2 stride = FIELD_SIZE + ${f(FIELD_GAP)};
  vec2 p = vWorld.xz - uFirstField;
  ivec2 field = ivec2(floor((p + ${f(FIELD_GAP / 2)}) / stride));
  field.x = clamp(field.x, 0, uPerRow - 1);
  field.y = clamp(field.y, 0, (uFieldCount - 1) / uPerRow);
  bool exists = field.y * uPerRow + field.x < uFieldCount;
  vec3 ray = vWorld - uCameraPos;
  vec3 way = normalize(ray);
  float wide = length(ray) * uPixel / sqrt(max(-way.y, 0.15));
  vec2 own = p - vec2(field) * stride;
  // the sun stands at the upper left, so shadows come from there
  int index = field.y * uPerRow + field.x;
  vec2 below = belowTurf(own, way);
  float around = 0.0;
  if (field.y > 0) around = turfShadow(below + vec2(0.0, stride.y));
  if (field.x > 0 && index <= uFieldCount) around = max(around, turfShadow(below + vec2(stride.x, 0.0)));
  vec3 color = exists ? groundColor(own, way, wide, around) : stageColor(around);
  outColor = vec4(groundLight(color, 1.0, sunlight(vWorld)), 1.0);
}
`;

/** Turns a corner of a square into a corner around the ball. */
const BILLBOARD = /* glsl */ `
vec3 billboard(vec3 center, vec3 toEye, float radius, vec2 corner) {
  vec3 side = normalize(cross(abs(toEye.y) > 0.99 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0), toEye));
  return center + (side * corner.x + cross(toEye, side) * corner.y) * radius;
}
`;

const LOOSE_INPUT = /* glsl */ `
in vec3 position;
in vec3 iPosition;
in vec4 iTurn;
in float iPatch;
void place(out vec3 center, out vec4 turn, out bool shows) {
  center = iPosition;
  turn = iTurn;
  shows = true;
}
`;

/** Where a flying ball is now. It lands in its slot, turned as the slot is. */
const FLIGHT_INPUT = /* glsl */ `
in vec3 position;
in vec3 iPosition;
in vec3 iTo;
in vec4 iTime;
#define iPatch iTo.z
uniform float uMoment;
uniform float uPour;
const float FALL = 0.66;
const float HOP = 0.9;
void place(out vec3 center, out vec4 turn, out bool shows) {
  float now = (uMoment * ${f(TIME_STEP)} - iTime.x) / iTime.y;
  shows = now < 1.0 && (now >= 0.0 || iTime.w > 0.5);
  float t = clamp(now, 0.0, 1.0);
  float phase = fract(iTo.x * 7.31 + iTo.y * 3.17) * 6.2831853;
  if (uPour > 0.5) {
    float y;
    if (t < FALL) y = iPosition.y * (1.0 - (t / FALL) * (t / FALL));
    else if (t < HOP) { float h = (t - FALL) / (HOP - FALL); y = iTime.z * 0.22 * h * (1.0 - h); }
    else { float h = (t - HOP) / (1.0 - HOP); y = iTime.z * 0.03 * h * (1.0 - h); }
    center = vec3(iPosition.x, ${f(BALL_RADIUS)} + y, iPosition.z);
  } else {
    float s = t * t * (3.0 - 2.0 * t);
    center = mix(iPosition, vec3(iTo.x, ${f(BALL_RADIUS)}, iTo.y), s);
    center.y += iTime.z * 4.0 * t * (1.0 - t) * (iPosition.y < 0.2 || t > 0.5 ? 1.0 : t * 2.0);
  }
  float angle = (1.0 - t) * 9.0;
  turn = vec4(sin(angle * 0.5) * vec3(cos(phase), 0.0, sin(phase)), cos(angle * 0.5));
}
`;

const createBallVertex = (input: string) => /* glsl */ `${HEADER}
uniform mat4 uView;
uniform mat4 uProjection;
uniform vec3 uCameraPos;
uniform float uPixel;
${input}
${BILLBOARD}
out vec3 vWorld;
flat out vec3 vCenter;
flat out vec4 vTurn;
flat out float vRadius;
flat out uint vPatch;
void main() {
  vec3 center;
  bool shows;
  place(center, vTurn, shows);
  vec3 toEye = uCameraPos - center;
  float distance = length(toEye);
  // a ball never gets smaller than a pixel
  vRadius = max(${f(BALL_RADIUS)}, distance * uPixel * 0.6);
  vCenter = center;
  vPatch = uint(iPatch + 0.5);
  float outline = vRadius * distance / sqrt(max(distance * distance - vRadius * vRadius, 1e-4));
  vWorld = billboard(center, toEye / distance, outline * 1.02, position.xy);
  gl_Position = shows ? uProjection * uView * vec4(vWorld, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
}
`;

export const looseVertex = createBallVertex(LOOSE_INPUT);
export const flightVertex = createBallVertex(FLIGHT_INPUT);

export const ballFragment = /* glsl */ `${HEADER}
in vec3 vWorld;
flat in vec3 vCenter;
flat in vec4 vTurn;
flat in float vRadius;
flat in uint vPatch;
out vec4 outColor;
${LIGHT}
void main() {
  vec3 ray = normalize(vWorld - uCameraPos);
  vec3 to = vCenter - uCameraPos;
  float along = dot(to, ray);
  vec3 aside = to - ray * along;
  float inside = vRadius * vRadius - dot(aside, aside);
  if (inside < 0.0) discard;
  vec3 n = -(aside + ray * sqrt(inside)) / vRadius;
  vec3 at = vCenter + n * vRadius;
  // the ground and the other balls keep light from the lower half
  float low = 1.0 - smoothstep(0.0, 0.9, vCenter.y - R);
  float open = mix(1.0, 0.45 + 0.55 * smoothstep(-0.9, 0.6, n.y), 0.45 + 0.55 * low);
  float sun = sunlight(at + n * 0.02);
  vec3 color = ballColor(colorOf(vPatch), n, vTurn, along * uPixel / vRadius, ray, open, sun);
  outColor = vec4(color, 1.0);
  gl_FragDepth = depthOf(at);
}
`;

const createShadowVertex = (input: string) => /* glsl */ `${HEADER}
uniform mat4 uSunMatrix;
uniform vec3 uSun;
uniform float uTexel;
${input}
${BILLBOARD}
out vec2 vCorner;
void main() {
  vec3 center;
  vec4 turn;
  bool shows;
  place(center, turn, shows);
  vCorner = position.xy;
  // far away, the shadow is as wide as one point of the shadow map
  vec3 at = billboard(center, uSun, max(${f(BALL_RADIUS)}, uTexel), position.xy);
  gl_Position = shows ? uSunMatrix * vec4(at, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
}
`;

export const looseShadowVertex = createShadowVertex(LOOSE_INPUT);
export const flightShadowVertex = createShadowVertex(FLIGHT_INPUT);

export const shadowFragment = /* glsl */ `${HEADER}
in vec2 vCorner;
out vec4 outColor;
void main() {
  if (dot(vCorner, vCorner) > 1.0) discard;
  outColor = vec4(1.0);
}
`;

export const averageFragment = /* glsl */ `${HEADER}
in vec2 vUv;
uniform sampler2D uFrame;
uniform float uWeight;
out vec4 outColor;
void main() { outColor = vec4(texture(uFrame, vUv).rgb, uWeight); }
`;

export const gradeFragment = /* glsl */ `${HEADER}
in vec2 vUv;
uniform sampler2D uFrame;
uniform vec2 uResolution;
out vec4 outColor;
float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
vec3 shoulder(vec3 c) {
  vec3 over = max(c - 0.9, 0.0);
  return min(c, 0.9) + 0.1 * (1.0 - exp(-over / 0.1));
}
vec3 encode(vec3 c) {
  return mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}
void main() {
  vec3 c = encode(shoulder(texture(uFrame, vUv).rgb));
  // Fine grain hides the steps of 8 bits in soft shadows
  outColor = vec4(c + (hash(floor(vUv * uResolution)) - 0.5) * 0.006, 1.0);
}
`;

export const goalVertex = /* glsl */ `${HEADER}
in vec3 position;
in vec3 normal;
in vec3 iGoal;
uniform mat4 uView;
uniform mat4 uProjection;
out vec3 vWorld;
out vec3 vNormal;
void main() {
  vec3 turn = vec3(iGoal.z, 1.0, iGoal.z);
  vWorld = position * turn + vec3(iGoal.x, 0.0, iGoal.y);
  vNormal = normal * turn;
  gl_Position = uProjection * uView * vec4(vWorld, 1.0);
}
`;

export const goalFragment = /* glsl */ `${HEADER}
in vec3 vWorld;
in vec3 vNormal;
out vec4 outColor;
${LIGHT}
void main() {
  vec3 n = normalize(vNormal);
  outColor = vec4(lit(mix(vec3(0.94), vec3(0.62), uDark), n, 0.75, sunlight(vWorld + n * 0.05)), 1.0);
}
`;

export const goalShadowVertex = /* glsl */ `${HEADER}
in vec3 position;
in vec3 iGoal;
uniform mat4 uSunMatrix;
out vec2 vCorner;
void main() {
  vCorner = vec2(0.0);
  vec3 world = position * vec3(iGoal.z, 1.0, iGoal.z) + vec3(iGoal.x, 0.0, iGoal.y);
  gl_Position = uSunMatrix * vec4(world, 1.0);
}
`;

/** A person of 1.80 m, made of soft shapes, as a measure for the balls. */
const PERSON = /* glsl */ `
float capsule(vec3 p, vec3 a, vec3 b, float ra, float rb) {
  vec3 pa = p - a;
  vec3 ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
float blend(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / k;
  return min(a, b) - h * h * k * 0.25;
}
float ellipsoid(vec3 p, vec3 r) {
  float a = length(p / r);
  float b = length(p / (r * r));
  return a * (a - 1.0) / max(b, 1e-4);
}
float person(vec3 p) {
  vec3 q = vec3(abs(p.x), p.yz);
  float side = p.x > 0.0 ? 1.0 : -1.0;
  float body = capsule(q * vec3(1.0, 1.0, 1.35), vec3(0.0, 1.02, 0.0), vec3(0.05, 1.34, 0.0), 0.128, 0.155) * 0.8;
  body = blend(body, capsule(q, vec3(0.0, 1.42, -0.01), vec3(0.165, 1.40, -0.01), 0.065, 0.06), 0.09);
  body = blend(body, capsule(q, vec3(0.0, 1.42, -0.01), vec3(0.0, 1.56, 0.01), 0.055, 0.05), 0.05);
  body = blend(body, capsule(q, vec3(0.05, 0.95, 0.0), vec3(0.075, 0.9, 0.0), 0.12, 0.11), 0.08);
  // the weight rests on one leg
  vec3 knee = side > 0.0 ? vec3(0.1, 0.5, 0.05) : vec3(0.095, 0.5, 0.01);
  vec3 ankle = side > 0.0 ? vec3(0.15, 0.09, 0.03) : vec3(0.1, 0.09, -0.03);
  body = blend(body, capsule(q, vec3(0.085, 0.88, 0.0), knee, 0.088, 0.06), 0.05);
  body = blend(body, capsule(q, knee, ankle, 0.06, 0.04), 0.03);
  body = blend(body, capsule(q, ankle + vec3(0.0, -0.045, -0.02), ankle + vec3(0.025, -0.055, 0.15), 0.042, 0.033), 0.03);
  // hands on the hips
  vec3 elbow = vec3(0.385, 1.13, -0.07);
  body = blend(body, capsule(q, vec3(0.185, 1.395, -0.01), elbow, 0.055, 0.04), 0.05);
  body = blend(body, capsule(q, elbow, vec3(0.165, 1.0, 0.04), 0.04, 0.032), 0.025);
  return min(body, ellipsoid(p - vec3(0.0, 1.67, 0.015), vec3(0.083, 0.125, 0.1)));
}
/** Distance along the ray, or -1. */
float findPerson(vec3 from, vec3 ray) {
  float t = 0.0;
  for (int i = 0; i < 64; i++) {
    float d = person(from + ray * t);
    if (d < 0.0012) return t;
    t += d * 0.9;
    if (t > 3.0) return -1.0;
  }
  return -1.0;
}
vec3 personNormal(vec3 p) {
  vec2 e = vec2(0.004, 0.0);
  return normalize(vec3(
    person(p + e.xyy) - person(p - e.xyy),
    person(p + e.yxy) - person(p - e.yxy),
    person(p + e.yyx) - person(p - e.yyx)));
}
`;

const PERSON_BOX = /* glsl */ `
uniform vec2 uPerson;
const vec3 PERSON_LOW = vec3(-0.5, 0.0, -0.3);
const vec3 PERSON_SIZE = vec3(1.0, 1.84, 0.6);
`;

export const personVertex = /* glsl */ `${HEADER}
in vec3 position;
uniform mat4 uView;
uniform mat4 uProjection;
${PERSON_BOX}
out vec3 vWorld;
void main() {
  vWorld = PERSON_LOW + position * PERSON_SIZE + vec3(uPerson.x, 0.0, uPerson.y);
  gl_Position = uProjection * uView * vec4(vWorld, 1.0);
}
`;

export const personFragment = /* glsl */ `${HEADER}
in vec3 vWorld;
out vec4 outColor;
${LIGHT}
${PERSON_BOX}
${PERSON}
void main() {
  vec3 foot = vec3(uPerson.x, 0.0, uPerson.y);
  vec3 ray = normalize(vWorld - uCameraPos);
  float t = findPerson(vWorld - foot, ray);
  if (t < 0.0) discard;
  vec3 at = vWorld + ray * t;
  vec3 p = at - foot;
  vec3 n = personNormal(p);
  float open = clamp(0.4 + 0.6 * person(p + n * 0.12) / 0.12, 0.0, 1.0);
  float own = findPerson(p + n * 0.02, uSun) < 0.0 ? 1.0 : 0.0;
  vec3 color = mix(vec3(0.055, 0.055, 0.07), vec3(0.7), uDark);
  float rim = pow(1.0 - max(dot(n, -ray), 0.0), 3.0) * 0.12;
  outColor = vec4(lit(color, n, open, own * sunlight(at + n * 0.05)) + rim * open, 1.0);
  gl_FragDepth = depthOf(at);
}
`;

export const personShadowVertex = /* glsl */ `${HEADER}
in vec3 position;
uniform mat4 uSunMatrix;
${PERSON_BOX}
out vec3 vPlace;
void main() {
  vPlace = PERSON_LOW + position * PERSON_SIZE;
  gl_Position = uSunMatrix * vec4(vPlace + vec3(uPerson.x, 0.0, uPerson.y), 1.0);
}
`;

export const personShadowFragment = /* glsl */ `${HEADER}
in vec3 vPlace;
uniform vec3 uSun;
out vec4 outColor;
${PERSON}
void main() {
  if (findPerson(vPlace, -uSun) < 0.0) discard;
  outColor = vec4(1.0);
}
`;

/** The net, as thin as mist. */
export const netFragment = /* glsl */ `${HEADER}
in vec3 vWorld;
in vec3 vNormal;
out vec4 outColor;
uniform vec3 uCameraPos;
uniform float uPixel;
uniform float uDark;
void main() {
  vec3 n = abs(normalize(vNormal));
  // two directions along the net, in meshes of 12 cm
  vec2 p = (n.x > 0.5 ? vWorld.zy : n.y > 0.8 ? vWorld.xz : vWorld.xy) / 0.12;
  float pixel = distance(vWorld, uCameraPos) * uPixel / 0.12;
  vec2 cord = 1.0 - smoothstep(0.035, 0.035 + pixel, abs(fract(p) - 0.5));
  float mesh = max(cord.x, cord.y) * 0.75;
  float alpha = mix(mesh, 0.13, smoothstep(0.15, 0.6, pixel));
  outColor = vec4(vec3(mix(1.0, 0.75, uDark)), alpha);
}
`;
