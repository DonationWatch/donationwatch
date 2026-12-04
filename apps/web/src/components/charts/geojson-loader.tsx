"use client";
import type { GeoJSONSourceInput } from "echarts/types/src/coord/geo/geoTypes.js";
import type { PropsWithChildren } from "react";

import { TrackedCountry } from "@donationwatch/core/types/country";
import { MapChart } from "echarts/charts";
import { VisualMapComponent } from "echarts/components";
import * as echarts from "echarts/core";
import { useEffect, useState } from "react";

import { useRequiredCountryConfig } from "@/components/providers/country-provider";

echarts.use([VisualMapComponent, MapChart]);

const GEOJSON_FILES: Partial<Record<TrackedCountry, string>> = {
  [TrackedCountry.germany]: "/geojson/germany.json",
  [TrackedCountry.austria]: "/geojson/austria.json",
  [TrackedCountry.europeanunion]: "/geojson/europe.json",
  [TrackedCountry.canada]: "/geojson/canada.json",
  [TrackedCountry.unitedstates]: "/geojson/unitedstates.json",
};

export const GeoJsonLoader = ({ children }: PropsWithChildren) => {
  const country = useRequiredCountryConfig();
  const [mapLoaded, setMapLoaded] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const map = echarts.getMap(country.code);
        if (!map) {
          const jsonPath = GEOJSON_FILES[country.id];
          if (jsonPath) {
            const res = await fetch(jsonPath);
            if (!res.ok) {
              throw new Error(`Failed to load geojson: ${res.statusText}`);
            }
            const data = (await res.json()) as GeoJSONSourceInput;
            echarts.registerMap(country.code, data);
          }
        }
        setMapLoaded(true);
      } catch (error) {
        console.error("Error loading map data:", error);
      }
    };

    void fetchData();
  }, [country]);

  return mapLoaded ? children : null;
};
