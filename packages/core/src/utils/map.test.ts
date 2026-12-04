import { describe, expect, test } from "vitest";

import { createLambertConformalConicProjection } from "./map";

describe("createLambertConformalConicProjection", () => {
  // Standard Germany/Central Europe LCC parameters
  const projection = createLambertConformalConicProjection({
    phi1: 48,
    phi2: 54,
    phi0: 51,
    lambda0: 10.5,
  });

  test("projects the origin (lambda0, phi0) to [0, 0]", () => {
    const [x, y] = projection.project([10.5, 51]);
    expect(x).toBeCloseTo(0, 6);
    expect(y).toBeCloseTo(0, 6);
  });

  test("projects symmetrically across the central meridian", () => {
    const [xWest, yWest] = projection.project([8.5, 51]);
    const [xEast, yEast] = projection.project([12.5, 51]);

    expect(xWest).toBeLessThan(0);
    expect(xEast).toBeGreaterThan(0);
    expect(xWest).toBeCloseTo(-xEast, 6);
    expect(yWest).toBeCloseTo(yEast, 6);
  });

  test("projects northern latitudes to smaller inverted y values than southern latitudes", () => {
    const [, yNorth] = projection.project([10.5, 54]);
    const [, ySouth] = projection.project([10.5, 48]);

    expect(yNorth).toBeLessThan(ySouth);
  });

  test("scales projected coordinates proportionally with Earth radius R", () => {
    const unitProjection = createLambertConformalConicProjection({
      phi1: 48,
      phi2: 54,
      phi0: 51,
      lambda0: 10.5,
      R: 1,
    });

    const [xUnit, yUnit] = unitProjection.project([13.405, 52.52]);
    const [xMeters, yMeters] = projection.project([13.405, 52.52]);

    expect(xMeters).toBeCloseTo(xUnit * 6_371_000, 3);
    expect(yMeters).toBeCloseTo(yUnit * 6_371_000, 3);
  });

  test.each<[string, [number, number]]>([
    ["origin", [10.5, 51]],
    ["Berlin", [13.405, 52.52]],
    ["Munich", [11.582, 48.1351]],
    ["Cologne", [6.9603, 50.9375]],
  ])("unproject(project(%s)) round-trips accurately", (_label, coords) => {
    const projected = projection.project(coords);
    const [lon, lat] = projection.unproject(projected);

    expect(lon).toBeCloseTo(coords[0], 6);
    expect(lat).toBeCloseTo(coords[1], 6);
  });
});
