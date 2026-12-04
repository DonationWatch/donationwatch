import { describe, expect, test } from "vitest";

import type { CountryConfig } from "../types/country-config";

import { buildElectionTimelineMarkArea } from "./election-marker";

const mockCountryConfig = {
  markers: {
    label: "General Election",
    dates: ["2017-09-24", "2021-09-26", "2025-02-23"],
  },
} as unknown as CountryConfig;

describe("buildElectionTimelineMarkArea", () => {
  test("builds mark lines only for years that match country election markers", () => {
    const markArea = buildElectionTimelineMarkArea(
      mockCountryConfig,
      ["2020", "2021", "2022", "2025"],
      false,
      false,
    );

    expect(markArea.data).toEqual([
      {
        name: "General Election\n2021",
        xAxis: new Date("2021-09-26").getTime(),
      },
      {
        name: "General Election\n2025",
        xAxis: new Date("2025-02-23").getTime(),
      },
    ]);
  });

  test("returns empty data when no requested years have election markers", () => {
    const markArea = buildElectionTimelineMarkArea(
      mockCountryConfig,
      ["2010", "2011"],
      false,
      false,
    );

    expect(markArea.data).toEqual([]);
  });

  test("differentiates styling and SVG icon between light and dark themes", () => {
    const light = buildElectionTimelineMarkArea(
      mockCountryConfig,
      ["2021"],
      false,
      false,
    );
    const dark = buildElectionTimelineMarkArea(
      mockCountryConfig,
      ["2021"],
      false,
      true,
    );

    expect(light.itemStyle?.color).not.toBe(dark.itemStyle?.color);
    expect(light.lineStyle?.color).not.toBe(dark.lineStyle?.color);
    expect(light.label?.rich?.icon?.backgroundColor).not.toEqual(
      dark.label?.rich?.icon?.backgroundColor,
    );
  });

  test("formats label as icon on mobile and name on desktop", () => {
    const desktop = buildElectionTimelineMarkArea(
      mockCountryConfig,
      ["2021"],
      false,
      false,
    );
    const mobile = buildElectionTimelineMarkArea(
      mockCountryConfig,
      ["2021"],
      true,
      false,
    );

    const desktopFormatter = desktop.label?.formatter as (params: {
      name: string;
    }) => string;
    const mobileFormatter = mobile.label?.formatter as (params: {
      name: string;
    }) => string;

    expect(desktopFormatter({ name: "General Election\n2021" })).toBe(
      "General Election\n2021",
    );
    expect(mobileFormatter({ name: "General Election\n2021" })).toBe("{icon|}");
  });
});
