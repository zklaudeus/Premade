"use client";

import { KpiCard } from "@/components/KpiCard";
import { type AnalyticsPeriod, PeriodFilter, filterByPeriod, getDateRange } from "@/components/PeriodFilter";
import { formatCLP } from "@/lib/format";
import type { DispatchEntry, ProductionEntry } from "@premade/types";
import { Label } from "@premade/ui/components/label";
import { Skeleton } from "@premade/ui/components/skeleton";
import { Switch } from "@premade/ui/components/switch";
import { TooltipProvider } from "@premade/ui/components/tooltip";
import { useMemo, useState } from "react";
import type { AnalyticsView } from "./AnalyticsDrawer";

interface Props {
  period: AnalyticsPeriod;
  onPeriodChange: (p: AnalyticsPeriod) => void;
  loading: boolean;
  projectCount: number;
  activeProjectCount: number;
  totalProd: number;
  totalDisp: number;
  typologyCount: number;
  totalObjective: number;
  totalFabCost: number;
  totalInvoicedValue: number;
  totalInvoicedQty: number;
  totalDispValue: number;
  totalCasasFab: number;
  totalCasasObj: number;
  onAnalytics: (view: AnalyticsView) => void;
  /** Raw entries needed for comparison calculation */
  rawProdEntries?: ProductionEntry[];
  rawDispEntries?: DispatchEntry[];
}

/** Calculate the previous-period equivalent range for comparison */
function getPreviousPeriodEntries<T extends { date: string }>(
  entries: T[],
  period: AnalyticsPeriod,
): T[] {
  if (period === "all") return [];
  const { start, end } = getDateRange(period);
  if (!start) return [];
  const durationMs = end.getTime() - start.getTime();
  const prevEnd = new Date(start.getTime() - 1);
  const prevStart = new Date(prevEnd.getTime() - durationMs);
  const prevStartStr = prevStart.toISOString().slice(0, 10);
  const prevEndStr = prevEnd.toISOString().slice(0, 10);
  return entries.filter((e) => e.date >= prevStartStr && e.date <= prevEndStr);
}

function calcChange(current: number, previous: number): number | null {
  if (previous === 0) return current > 0 ? 1 : null;
  return (current - previous) / previous;
}

export function KpiSection({
  period, onPeriodChange, loading,
  projectCount, activeProjectCount,
  totalProd, totalDisp,
  typologyCount, totalObjective,
  totalFabCost, totalInvoicedValue, totalInvoicedQty, totalDispValue,
  totalCasasFab, totalCasasObj,
  onAnalytics,
  rawProdEntries, rawDispEntries,
}: Props) {
  const [showComparison, setShowComparison] = useState(false);

  const prevProd = useMemo(
    () => (rawProdEntries ? getPreviousPeriodEntries(rawProdEntries, period) : []),
    [rawProdEntries, period],
  );
  const prevDisp = useMemo(
    () => (rawDispEntries ? getPreviousPeriodEntries(rawDispEntries, period) : []),
    [rawDispEntries, period],
  );

  const prevTotalProd = prevProd.reduce((s, e) => s + e.quantity, 0);
  const prevTotalDisp = prevDisp.reduce((s, e) => s + e.quantity, 0);
  const prevStock = prevTotalProd - prevTotalDisp;

  const changeProd = calcChange(totalProd, prevTotalProd);
  const changeDisp = calcChange(totalDisp, prevTotalDisp);
  const changeStock = calcChange(totalProd - totalDisp, prevStock);

  if (loading) {
    return (
      <>
        <div className="flex items-center justify-between">
          <PeriodFilter period={period} onPeriodChange={onPeriodChange} />
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-1">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={`kpi-sk-${i}`} className="py-2 space-y-1.5">
              <Skeleton className="h-4 w-20" />
              <Skeleton className="h-6 w-14" />
            </div>
          ))}
        </div>
      </>
    );
  }

  return (
    <>
      <div className="flex items-center justify-between">
        <PeriodFilter period={period} onPeriodChange={onPeriodChange} />
        {period !== "all" && (
          <div className="flex items-center gap-2">
            <Switch id="compare" checked={showComparison} onCheckedChange={setShowComparison} />
            <Label htmlFor="compare" className="text-[10px] font-medium text-gray-500 cursor-pointer">
              Comparar
            </Label>
          </div>
        )}
      </div>
      <TooltipProvider delayDuration={200}>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-1">
          <KpiCard label="Proyectos" value={projectCount}
            tooltip={`${activeProjectCount} activos de ${projectCount} totales`}
            onClick={() => onAnalytics("projects")} />
          <KpiCard label="Componentes fabricados" value={totalProd}
            tooltip="Total de componentes producidos en el periodo"
            change={changeProd} showChange={showComparison}
            onClick={() => onAnalytics("production")} />
          <KpiCard label="Componentes despachados" value={totalDisp}
            tooltip="Total de componentes despachados en el periodo"
            change={changeDisp} showChange={showComparison} />
          <KpiCard label="Stock" value={totalProd - totalDisp}
            tooltip="Fabricados − Despachados"
            change={changeStock} showChange={showComparison} />
          <KpiCard label="Tipologías" value={typologyCount}
            tooltip={`Objetivo total: ${totalObjective} unidades`}
            onClick={() => onAnalytics("products")} />
          <KpiCard label="Costo fabricación" value={formatCLP(totalFabCost)}
            tooltip="Σ costo componentes × cantidad producida" />
          <KpiCard label="Facturado" value={formatCLP(totalInvoicedValue)}
            tooltip={`${totalInvoicedQty} componentes facturados`} />
          <KpiCard label="Valor despachos" value={formatCLP(totalDispValue)}
            tooltip="Total despachos (con precio unitario)" />
          {totalCasasObj > 0 && (
            <KpiCard label="Tipologías fabricadas"
              value={`${totalCasasFab} / ${totalCasasObj}`}
              tooltip={`${Math.round((totalCasasFab / totalCasasObj) * 100)}% completado`} />
          )}
        </div>
      </TooltipProvider>
    </>
  );
}
