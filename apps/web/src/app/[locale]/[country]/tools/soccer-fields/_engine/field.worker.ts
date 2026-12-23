import type { FieldRequest, FieldResponse } from "./messages";

import {
  arrange,
  type Before,
  type PatchContent,
  patchesOfBalls,
} from "./arrange";
import { BallPhysics } from "./ball-physics";
import { POSE_SIZE } from "./messages";

// The page types know `self` as a window, but this file runs in a worker
const scope = self as unknown as {
  onmessage: ((event: MessageEvent<FieldRequest>) => void) | null;
  postMessage: (message: FieldResponse, transfer: Transferable[]) => void;
};

let patches: Uint32Array = new Uint32Array(0);
let content: PatchContent = {
  patchBalls: new Uint32Array(0),
  isBundle: new Uint8Array(0),
  parties: new Uint8Array(0),
};
let maxLoose = 0;
let physics: BallPhysics | null = null;
let before: Before | null = null;

/** Notes where the loose balls lie, so they can start from there. */
const keepLoose = () => {
  if (!before || !physics) return;
  const loose = new Map<number, [number, number, number]>();
  for (let i = 0; i < physics.count; i++) {
    loose.set(physics.balls[i], physics.position(i));
  }
  before = { ...before, loose };
};

scope.onmessage = ({ data }) => {
  switch (data.type) {
    case "load": {
      content = data;
      ({ maxLoose } = data);
      patches = patchesOfBalls(data.patchBalls);
      physics = null;
      before = null;
      return;
    }
    case "arrange": {
      const { plan, run, arrival, maxFlights } = data;
      keepLoose();
      const { homes, slots, message } = arrange(
        plan,
        content,
        patches,
        before,
        before || arrival !== "move" ? arrival : "pour",
        maxFlights,
      );
      before = { plan, homes, loose: new Map() };
      physics = new BallPhysics(plan, slots, maxLoose);
      const transfer: ArrayBufferView<ArrayBuffer>[] = [
        message.cells,
        message.flights,
        message.landed,
        message.boxes,
      ];
      if (message.leaving) transfer.push(message.leaving);
      scope.postMessage(
        { type: "arranged", run, ...message },
        transfer.map(({ buffer }) => buffer),
      );
      return;
    }
    case "kick": {
      physics?.kick(data.x, data.z, data.radius, data.speed, data.goal);
      return;
    }
    case "step": {
      if (!physics) return;
      const { run, seconds, foot, buffer } = data;
      physics.step(seconds, foot);
      const { count, isResting } = physics;
      const size = count * POSE_SIZE;
      const poses =
        buffer && buffer.length >= size
          ? buffer
          : new Float32Array(Math.ceil(size * 1.5));
      physics.writePoses(poses, (ball) => patches[ball]);
      const emptied = Uint32Array.from(physics.emptied);
      physics.emptied = [];
      scope.postMessage(
        { type: "stepped", run, count, poses, emptied, isResting },
        [poses.buffer, emptied.buffer],
      );
      return;
    }
  }
};
