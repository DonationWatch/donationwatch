"use client";

import type { ReactNode } from "react";

import type { RouteDonationsStatus } from "@/hooks/use-route-donations";

import { FilterEmptyState } from "@/components/filter/filter-empty-state";
import Loading from "@/components/loading/loading";
import { useClientTranslations as useTranslations } from "@/hooks/use-client-translations";

interface RouteDonationsBoundaryProps {
  status: RouteDonationsStatus;
  onResetFilters: () => void;
  loadingFallback?: ReactNode;
  children: ReactNode;
}

export function RouteDonationsBoundary({
  status,
  onResetFilters,
  loadingFallback,
  children,
}: RouteDonationsBoundaryProps) {
  const tData = useTranslations("data");

  if (status === "loading") return loadingFallback ?? <Loading />;
  if (status === "error") return <div>{tData("error")}</div>;
  if (status === "empty") return <FilterEmptyState onReset={onResetFilters} />;

  return children;
}
