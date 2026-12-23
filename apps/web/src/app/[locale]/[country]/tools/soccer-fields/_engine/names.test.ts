import { describe, expect, it } from "vitest";

import { type NamedArea, placeBehind, placeOnTop } from "./names";

const area = (id: number, left: number, right: number): NamedArea => ({
  id,
  left,
  right,
  y: 200,
  width: 80,
});

const HEIGHT = 20;
const space = { width: 600, height: HEIGHT, taken: [] };

describe("placeBehind", () => {
  it("puts the names of wide areas right behind them", () => {
    const names = placeBehind(
      [area(0, 0, 200), area(1, 200, 400), area(2, 400, 600)],
      space,
    );
    expect(names.map(({ id }) => id).toSorted()).toEqual([0, 1, 2]);
    expect(new Set(names.map(({ y }) => y)).size).toBe(1);
    expect(names.every(({ pole }) => pole === 0)).toBe(true);
  });

  it("raises names of narrow areas, so that none covers another one", () => {
    const areas = [0, 1, 2, 3, 4].map((i) =>
      area(i, 200 + i * 30, 225 + i * 30),
    );
    const names = placeBehind(areas, space);
    expect(names).toHaveLength(5);
    for (const a of names) {
      // each pole ends on the area of its name
      expect(a.x + a.pole).toBeCloseTo(212.5 + a.id * 30);
      expect(a.y + HEIGHT / 2 + a.stem).toBeCloseTo(200);
      for (const b of names) {
        if (a === b) continue;
        const isApart =
          Math.abs(a.x - b.x) >= 80 || Math.abs(a.y - b.y) >= HEIGHT;
        expect(isApart).toBe(true);
      }
    }
  });

  it("leaves out the least important names when there is no space", () => {
    const areas = Array.from({ length: 30 }, (_, i) =>
      area(i, 585 - i * 19, 590 - i * 19),
    );
    const ids = placeBehind(areas, { ...space, height: 40 }).map(
      ({ id }) => id,
    );
    expect(ids.length).toBeGreaterThan(0);
    expect(ids.length).toBeLessThan(30);
    expect(Math.max(...ids)).toBe(ids.length - 1);
  });
});

describe("placeOnTop", () => {
  it("stops at the first name without space", () => {
    const at = (id: number, x: number) => ({ id, x, y: 100, width: 80 });
    const names = placeOnTop([at(0, 100), at(1, 101), at(2, 300)], {
      ...space,
      taken: [{ left: 0, right: 600, top: 110, bottom: 200 }],
    });
    expect(names.map(({ id }) => id)).toEqual([0]);
  });
});
