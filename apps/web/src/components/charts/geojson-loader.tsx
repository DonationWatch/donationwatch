"use client";
import type { PropsWithChildren, ReactNode } from "react";

import { useEffect, useState } from "react";

import { useRequiredCountryConfig } from "@/components/providers/country-provider";

/**
 * Renders `children` once the country's GeoJSON map is registered with
 * ECharts, and `fallback` until then. ECharts' map modules load with the
 * GeoJSON, so the fallback also covers that chunk. Renders nothing if the
 * map fails to load.
 */
export const GeoJsonLoader = ({
  fallback = null,
  children,
}: PropsWithChildren<{ fallback?: ReactNode }>) => {
  const country = useRequiredCountryConfig();
  const [result, setResult] = useState<{
    countryCode: string;
    status: "ready" | "error";
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    void import("./register-geojson")
      .then((mod) => mod.registerCountryGeoJson(country))
      .then(() => {
        if (!cancelled)
          setResult({ countryCode: country.code, status: "ready" });
      })
      .catch((error: unknown) => {
        console.error("Error loading map data:", error);
        if (!cancelled)
          setResult({ countryCode: country.code, status: "error" });
      });
    return () => {
      cancelled = true;
    };
  }, [country]);

  if (result?.countryCode !== country.code) return fallback;
  return result.status === "ready" ? children : null;
};
