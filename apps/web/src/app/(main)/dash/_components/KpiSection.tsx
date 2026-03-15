"use client";

import { KpiCard } from "@/components/KpiCard";
import { type AnalyticsPeriod, PeriodFilter } from "@/components/PeriodFilter";
import { formatCLP } from "@/lib/format";
import { Skeleton } from "@premade/ui/components/skeleton";
import type { AnalyticsView } from "./AnalyticsDrawer";

interface Props {
  period: AnalyticsPeriod;
  onPeriodChange: (p: AnalyticsPeriod) => void;
  loading: boolean;
  projectCount: number;
  activeProjectCount: number;
  totalProd: number;
  totalDisp: number;
  totalM2Prod: number;
  totalM2Disp: number;
  typologyCount: number;
  totalObjective: number;
  totalFabCost: number;
  totalInvoicedValue: number;
  totalInvoicedQty: number;
  totalDispValue: number;
  totalCasasFab: number;
  totalCasasObj: number;
  onAnalytics: (view: AnalyticsView) => void;
}

export function KpiSection({
  period, onPeriodChange, loading,
  projectCount, activeProjectCount,
  totalProd, totalDisp, totalM2Prod, totalM2Disp,
  typologyCount, totalObjective,
  totalFabCost, totalInvoicedValue, totalInvoicedQty, totalDispValue,
  totalCasasFab, totalCasasObj,
  onAnalytics,
}: Props) {
  if (loading) {
    return (
      <>
        <PeriodFilter period={period} onPeriodChange={onPeriodChange} />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={`kpi-sk-${i}`} className="rounded-xl border border-gray-200 p-4 space-y-2">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-8 w-16" />
            </div>
          ))}
        </div>
      </>
    );
  }

  return (
    <>
      <PeriodFilter period={period} onPeriodChange={onPeriodChange} />
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <KpiCard variant="border" label="Proyectos" value={projectCount}
          subtitle={`${activeProjectCount} activos`} onClick={() => onAnalytics("projects")} />
        <KpiCard variant="border" label="Componentes fabricados" value={totalProd}
          subtitle={totalM2Prod > 0 ? `${totalM2Prod.toFixed(1)} m²` : "componentes"}
          onClick={() => onAnalytics("production")} />
        <KpiCard variant="border" label="Componentes despachados" value={totalDisp}
          subtitle={totalM2Disp > 0 ? `${totalM2Disp.toFixed(1)} m²` : "componentes"} />
        <KpiCard variant="border" label="Stock" value={totalProd - totalDisp}
          subtitle="Fabricado − despachado" />
        <KpiCard variant="border" label="Tipologías" value={typologyCount}
          subtitle={`Objetivo: ${totalObjective} unidades`} onClick={() => onAnalytics("products")} />
        <KpiCard variant="border" label="Costo fabricación" value={formatCLP(totalFabCost)}
          subtitle="Σ costo componentes × cantidad" />
        <KpiCard variant="border" label="Facturado" value={formatCLP(totalInvoicedValue)}
          subtitle={`${totalInvoicedQty} componentes facturados`} />
        <KpiCard variant="border" label="Valor despachos" value={formatCLP(totalDispValue)}
          subtitle="Total despachos (con precio)" />
        {totalCasasObj > 0 && (
          <KpiCard variant="border" label="Tipologías fabricadas"
            value={`${totalCasasFab} / ${totalCasasObj}`}
            subtitle={`${Math.round((totalCasasFab / totalCasasObj) * 100)}% completado`} />
        )}
      </div>
    </>
  );
}
