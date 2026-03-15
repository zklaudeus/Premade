"use client";

import { Card, CardContent } from "@premade/ui/components/card";
import { Skeleton } from "@premade/ui/components/skeleton";

interface PageSkeletonProps {
  /** Number of KPI cards to show (0 to hide) */
  kpiCount?: number;
  /** Number of table row skeletons (0 to hide) */
  tableRows?: number;
  /** Show title skeleton */
  showTitle?: boolean;
  /** Show action button skeleton in header */
  showAction?: boolean;
}

export function PageSkeleton({
  kpiCount = 4,
  tableRows = 4,
  showTitle = true,
  showAction = false,
}: PageSkeletonProps) {
  return (
    <div>
      {(showTitle || showAction) && (
        <div className="flex items-center justify-between mb-6">
          {showTitle && <Skeleton className="h-8 w-40" />}
          {showAction && <Skeleton className="h-9 w-36" />}
        </div>
      )}
      {kpiCount > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          {Array.from({ length: kpiCount }).map((_, i) => (
            <Card key={`kpi-sk-${i}`}>
              <CardContent className="pt-4 space-y-2">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-8 w-16" />
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      {tableRows > 0 && (
        <div className="space-y-3">
          {Array.from({ length: tableRows }).map((_, i) => (
            <Skeleton key={`row-sk-${i}`} className="h-12 w-full" />
          ))}
        </div>
      )}
    </div>
  );
}
