import type { CountryConfig } from "@donationwatch/core/types/country-config";
import type { GeoJSONSourceInput } from "echarts/types/src/coord/geo/geoTypes.js";

import { TrackedCountry } from "@donationwatch/core/types/country";
import { MapChart } from "echarts/charts";
import { VisualMapComponent } from "echarts/components";
import * as echarts from "echarts/core";

echarts.use([VisualMapComponent, MapChart]);

const GEOJSON_FILES: Partial<Record<TrackedCountry, string>> = {
  [TrackedCountry.germany]: "/geojson/germany.json",
  [TrackedCountry.austria]: "/geojson/austria.json",
  [TrackedCountry.europeanunion]: "/geojson/europe.json",
  [TrackedCountry.canada]: "/geojson/canada.json",
  [TrackedCountry.unitedstates]: "/geojson/unitedstates.json",
};

/** Registers the country's GeoJSON map with ECharts, fetching it on first use. */
export const registerCountryGeoJson = async (
  country: CountryConfig,
): Promise<void> => {
  if (echarts.getMap(country.code)) return;

  const jsonPath = GEOJSON_FILES[country.id];
  if (!jsonPath) return;

  const res = await fetch(jsonPath);
  if (!res.ok) {
    throw new Error(`Failed to load geojson: ${res.statusText}`);
  }
  const data = (await res.json()) as GeoJSONSourceInput;
  echarts.registerMap(country.code, data);
};
