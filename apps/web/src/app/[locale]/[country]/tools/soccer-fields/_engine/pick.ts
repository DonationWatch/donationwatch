import { BALL_RADIUS, COLUMNS, PITCH, ROWS } from "../measure";
import { cellAtPoint, cellPosition, type Point } from "./layout";

interface Vector {
  x: number;
  y: number;
  z: number;
}

/** The six directions from a slot to its neighbors. */
const SIDES = Array.from({ length: 6 }, (_, i) => ({
  x: Math.cos((i * Math.PI) / 3),
  z: Math.sin((i * Math.PI) / 3),
}));

/** As in the shader: a flat ray over empty slots stops here. */
const MAX_SLOTS = 64;

/**
 * The first resting ball on a ray from `eye`, and how far away its center is.
 * Goes from slot to slot as the shader does, so that the pointer finds the
 * ball that the picture shows. `ray` has a length of 1.
 */
export const ballOnRay = (
  field: Point,
  eye: Vector,
  ray: Vector,
  hasBall: (column: number, row: number) => boolean,
): { column: number; row: number; distance: number } | null => {
  if (ray.y >= 0) return null;
  const end = -eye.y / ray.y;
  let t = Math.max(0, (BALL_RADIUS * 2 - eye.y) / ray.y);
  let x = eye.x + ray.x * t;
  let z = eye.z + ray.z * t;
  let [column, row] = cellAtPoint(field, x, z);
  for (let i = 0; i < MAX_SLOTS && t < end; i++) {
    const center = cellPosition(field, column, row);
    const isOnField = column >= 0 && row >= 0 && column < COLUMNS && row < ROWS;
    if (isOnField && hasBall(column, row)) {
      const dx = center.x - eye.x;
      const dy = BALL_RADIUS - eye.y;
      const dz = center.z - eye.z;
      const distance = dx * ray.x + dy * ray.y + dz * ray.z;
      const aside = Math.hypot(
        dx - ray.x * distance,
        dy - ray.y * distance,
        dz - ray.z * distance,
      );
      if (aside <= BALL_RADIUS) return { column, row, distance };
    }
    let leave = Infinity;
    let next = SIDES[0];
    for (const side of SIDES) {
      const speed = ray.x * side.x + ray.z * side.z;
      if (speed < 1e-6) continue;
      const gone = (x - center.x) * side.x + (z - center.z) * side.z;
      const way = (PITCH / 2 - gone) / speed;
      if (way >= leave) continue;
      leave = way;
      next = side;
    }
    if (leave === Infinity) return null;
    t += Math.max(0, leave);
    x = eye.x + ray.x * t;
    z = eye.z + ray.z * t;
    [column, row] = cellAtPoint(
      field,
      center.x + next.x * PITCH,
      center.z + next.z * PITCH,
    );
  }
  return null;
};
