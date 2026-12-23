/** An area with a name, by the ends of its far edge in the picture (pixels). */
export interface NamedArea {
  id: number;
  left: number;
  right: number;
  /** The far edge. The names stand behind it. */
  y: number;
  /** Width of the name. */
  width: number;
}

/** A name by its middle, with a pole down to its area. */
export interface PlacedName {
  id: number;
  x: number;
  y: number;
  /** From the middle of the name to its pole. */
  pole: number;
  /** Length of the pole. */
  stem: number;
}

export interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

interface Space {
  width: number;
  /** Height of each name. */
  height: number;
  /** Places that stay free. */
  taken: readonly Box[];
}

const EDGE = 4;
const GAP = 3;
/** The pole of a flag stands this far from the end of the name. */
const POLE = 10;
const MAX_ROWS = 7;

const touches = (a: Box, b: Box, gap: number) =>
  a.left < b.right + gap &&
  b.left < a.right + gap &&
  a.top < b.bottom + gap &&
  b.top < a.bottom + gap;

/**
 * Names as flags on both sides of a tent: the first `split` ones reach to the
 * left and the others to the right, so that no pole crosses a name.
 */
const raise = (
  areas: readonly NamedArea[],
  split: number,
  { width, height, taken }: Space,
): { names: PlacedName[]; cost: number } | null => {
  const boxes: Box[] = [...taken];
  const poles: Box[] = [];
  const names: PlacedName[] = [];
  let cost = 0;
  const order = [...areas.keys()];
  const sorted = [...order.slice(0, split), ...order.slice(split).toReversed()];
  for (const [step, index] of sorted.entries()) {
    const { id, left, right, y, width: own } = areas[index];
    const at = (left + right) / 2;
    const flag = index < split ? at - own + POLE : at - POLE;
    // a name over the middle of a later area would be in the way of its pole
    const isInWay = sorted.slice(step + 1).some((later) => {
      const middle = (areas[later].left + areas[later].right) / 2;
      return Math.abs(middle - at) < own / 2 + 2;
    });
    const starts = (isInWay ? [flag] : [at - own / 2, flag]).map((start) =>
      Math.max(EDGE, Math.min(width - EDGE - own, start)),
    );
    let found: { box: Box; pole: Box; row: number } | null = null;
    for (let row = 0; row < MAX_ROWS && !found; row++) {
      const bottom = y - GAP - row * (height + GAP);
      for (const start of starts) {
        const box = {
          left: start,
          right: start + own,
          top: bottom - height,
          bottom,
        };
        const pole = { left: at - 1, right: at + 1, top: bottom, bottom: y };
        const isOnPole = box.left < at - 2 && box.right > at + 2;
        if (!isOnPole || box.left < EDGE || box.top < EDGE) continue;
        if (boxes.some((other) => touches(box, other, GAP - 0.5))) continue;
        if (boxes.some((other) => touches(pole, other, 1))) continue;
        if (poles.some((other) => touches(box, other, 2))) continue;
        found = { box, pole, row };
        break;
      }
    }
    if (!found) return null;
    const { box, pole, row } = found;
    boxes.push(box);
    poles.push(pole);
    cost += row + row * row * 0.2;
    const x = (box.left + box.right) / 2;
    const middle = (box.top + box.bottom) / 2;
    names.push({ id, x, y: middle, pole: at - x, stem: y - box.bottom });
  }
  return { names, cost };
};

/**
 * Places the names of areas that lie side by side. `areas` starts with the
 * most important one. Where the space is short, the last ones have no name, so
 * a small area never has one while a bigger one goes without.
 */
export const placeBehind = (
  areas: readonly NamedArea[],
  space: Space,
): PlacedName[] => {
  for (let count = areas.length; count > 0; count--) {
    const side = areas
      .slice(0, count)
      .toSorted((a, b) => a.left + a.right - b.left - b.right);
    let best: ReturnType<typeof raise> = null;
    for (let split = count; split >= 0; split--) {
      const next = raise(side, split, space);
      if (next && (!best || next.cost < best.cost - 0.01)) best = next;
    }
    if (best) return best.names;
  }
  return [];
};

/** Places names on their areas, and stops at the first one without space. */
export const placeOnTop = (
  areas: readonly { id: number; x: number; y: number; width: number }[],
  { width, height, taken }: Space,
): PlacedName[] => {
  const boxes = [...taken];
  const names: PlacedName[] = [];
  for (const { id, x, y, width: own } of areas) {
    const boxAt = (middle: number): Box => ({
      left: x - own / 2,
      right: x + own / 2,
      top: middle - height / 2,
      bottom: middle + height / 2,
    });
    const free = [y, y - height / 3, y + height / 3].find((middle) => {
      const box = boxAt(middle);
      return (
        box.left >= 0 &&
        box.right <= width &&
        boxes.every((other) => !touches(box, other, 1))
      );
    });
    if (free === undefined) break;
    boxes.push(boxAt(free));
    names.push({ id, x, y: free, pole: 0, stem: 0 });
  }
  return names;
};
