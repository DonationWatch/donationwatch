import { PerspectiveCamera, Vector3 } from "three";

import type { Ground } from "./layout";

const FOV = 26;
const radians = (degrees: number) => (degrees * Math.PI) / 180;

/** Where the camera looks at, from where, and how far away it is. */
export interface CameraPose {
  x: number;
  z: number;
  distance: number;
  /** 0 looks from the side of the field, a quarter turn along the field. */
  yaw: number;
  /** Angle above the ground, in degrees. */
  pitch: number;
}

/** Free space at the edges, as a share of the picture. */
export interface CameraMargin {
  side: number;
  top: number;
  bottom: number;
}

export const mixPoses = (
  a: CameraPose,
  b: CameraPose,
  t: number,
): CameraPose => ({
  x: a.x + (b.x - a.x) * t,
  z: a.z + (b.z - a.z) * t,
  // equal steps of the distance look slower from far away
  distance: a.distance * (b.distance / a.distance) ** t,
  yaw: a.yaw + (b.yaw - a.yaw) * t,
  pitch: a.pitch + (b.pitch - a.pitch) * t,
});

/** A camera above the ground, which can put a part of it into the picture. */
export class FieldCamera {
  readonly three = new PerspectiveCamera(FOV, 1, 0.1, 2000);
  private readonly point = new Vector3();

  setAspect(aspect: number): void {
    this.three.aspect = aspect;
  }

  look({ x, z, distance, yaw, pitch }: CameraPose): void {
    const camera = this.three;
    const flat = Math.cos(radians(pitch)) * distance;
    camera.position.set(
      x + Math.sin(yaw) * flat,
      Math.sin(radians(pitch)) * distance,
      z + Math.cos(yaw) * flat,
    );
    camera.lookAt(x, 0, z);
    camera.near = distance * 0.08;
    camera.far = distance * 25;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
  }

  /** The closest pose that shows all of `ground`. */
  fit(
    ground: Ground,
    yaw: number,
    pitch: number,
    margin: CameraMargin,
    /** Higher points that must be in the picture too. */
    tops: readonly Vector3[] = [],
  ): CameraPose {
    const pose: CameraPose = {
      x: (ground.minX + ground.maxX) / 2,
      z: (ground.minZ + ground.maxZ) / 2,
      distance: 1,
      yaw,
      pitch,
    };
    const middleY = margin.bottom - margin.top;
    // the middle of the ground is not in the middle of the picture
    for (let round = 0; round < 4; round++) {
      let near = 0.5;
      let far = 6000;
      for (let i = 0; i < 26; i++) {
        pose.distance = (near + far) / 2;
        const extent = this.extent(ground, pose, tops);
        const fits =
          extent.isInFront &&
          extent.right - extent.left <= 2 - 4 * margin.side &&
          extent.top - extent.bottom <= 2 - 2 * margin.top - 2 * margin.bottom;
        if (fits) far = pose.distance;
        else near = pose.distance;
      }
      pose.distance = far;
      const { left, right, top, bottom } = this.extent(ground, pose, tops);
      const middle = this.groundAt(
        (left + right) / 2,
        (top + bottom) / 2 - middleY,
      );
      if (!middle) break;
      pose.x = middle.x;
      pose.z = middle.z;
    }
    return pose;
  }

  /** The place at a height that is behind a point of the picture. */
  groundAt(x: number, y: number, height = 0): { x: number; z: number } | null {
    const { position } = this.three;
    const ray = this.point.set(x, y, 0.5).unproject(this.three).sub(position);
    return this.groundOn(ray, height);
  }

  /** Where a ray from the camera reaches a height. */
  groundOn(ray: Vector3, height: number): { x: number; z: number } | null {
    const { position } = this.three;
    if (ray.y > -1e-6) return null;
    const t = (height - position.y) / ray.y;
    return { x: position.x + ray.x * t, z: position.z + ray.z * t };
  }

  /** Point of the picture (-1 to 1) for a place. */
  project(x: number, y: number, z: number): { x: number; y: number } {
    const { point } = this;
    point.set(x, y, z).project(this.three);
    return { x: point.x, y: point.y };
  }

  /** The part of a line on the ground that lies before the camera. */
  projectLine(
    from: { x: number; z: number },
    to: { x: number; z: number },
  ): [{ x: number; y: number }, { x: number; y: number }] | null {
    const { three, point } = this;
    const depths = [from, to].map(
      ({ x, z }) =>
        -point.set(x, 0, z).applyMatrix4(three.matrixWorldInverse).z,
    );
    const [a, b] = depths;
    const near = three.near;
    if (a < near && b < near) return null;
    const cut = (near - a) / (b - a);
    const at = (t: number) =>
      this.project(
        from.x + (to.x - from.x) * t,
        0,
        from.z + (to.z - from.z) * t,
      );
    return [at(a < near ? cut : 0), at(b < near ? cut : 1)];
  }

  private extent(
    { minX, maxX, minZ, maxZ }: Ground,
    pose: CameraPose,
    tops: readonly Vector3[],
  ) {
    this.look(pose);
    let left = Infinity;
    let right = -Infinity;
    let top = -Infinity;
    let bottom = Infinity;
    let isInFront = true;
    const { point } = this;
    for (let i = 0; i < 4 + tops.length; i++) {
      if (i < 4) point.set(i & 1 ? maxX : minX, 0, i & 2 ? maxZ : minZ);
      else point.copy(tops[i - 4]);
      point.project(this.three);
      isInFront &&= point.z < 1;
      left = Math.min(left, point.x);
      right = Math.max(right, point.x);
      top = Math.max(top, point.y);
      bottom = Math.min(bottom, point.y);
    }
    return { left, right, top, bottom, isInFront };
  }
}
