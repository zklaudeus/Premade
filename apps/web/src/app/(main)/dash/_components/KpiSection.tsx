"use client";

import { KpiCard } from "@/components/KpiCard";
import { formatCLP } from "@/lib/format";
import type { DispatchEntry, Product, ProductionEntry, Project } from "@premade/types";
import { Skeleton } from "@premade/ui/components/skeleton";
import { TooltipProvider } from "@premade/ui/components/tooltip";
import { useMemo } from "react";
import type { VariableWithContext } from "../_hooks/useDashboardData";

interface Props {
  loading: boolean;
  rawProdEntries: ProductionEntry[];
  rawDispEntries: DispatchEntry[];
  projects: Project[];
  effectiveVariables: VariableWithContext[];
  effectiveProducts: Map<string, Product[]>;
}

export function KpiSection({
  loading,
  rawProdEntries,
  rawDispEntries,
  projects,
  effectiveVariables,
  effectiveProducts,
}: Props) {
  // ── Price map ─────────────────────────────────────────────
  const varPriceMap = useMemo(() => {
    const m = new Map<string, number>();
    const pp = new Map<string, number>();
    for (const [, prods] of effectiveProducts)
      for (const p of prods) if (p.price) pp.set(p.id, p.price);
    for (const v of effectiveVariables) m.set(v.id, v.price ?? pp.get(v.productId) ?? 0);
    return m;
  }, [effectiveVariables, effectiveProducts]);

  // ── Avance global (all-time) ──────────────────────────────
  const avanceGlobal = useMemo(() => {
    const prodByVar = new Map<string, number>();
    for (const e of rawProdEntries)
      prodByVar.set(e.variableId, (prodByVar.get(e.variableId) ?? 0) + e.quantity);

    let totalReq = 0;
    let totalProdQty = 0;
    const totalHouses = projects.reduce((s, p) => s + (p.totalHouses ?? 0), 0);
    for (const v of effectiveVariables) {
      const req = v.requiredPerUnit * totalHouses;
      totalReq += req;
      totalProdQty += Math.min(prodByVar.get(v.id) ?? 0, req);
    }
    return totalReq > 0 ? Math.round((totalProdQty / totalReq) * 100) : 0;
  }, [rawProdEntries, effectiveVariables, projects]);

  // ── Stock (all-time cumulative) ───────────────────────────
  const stock = useMemo(() => {
    const allProd = rawProdEntries.reduce((s, e) => s + e.quantity, 0);
    const allDisp = rawDispEntries.reduce((s, e) => s + e.quantity, 0);
    return allProd - allDisp;
  }, [rawProdEntries, rawDispEntries]);

  // ── Sin facturar (all-time) ───────────────────────────────
  const uninvoicedValue = useMemo(() => {
    return rawDispEntries
      .filter((e) => !e.invoiced)
      .reduce((s, e) => s + e.quantity * (varPriceMap.get(e.variableId) ?? 0), 0);
  }, [rawDispEntries, varPriceMap]);

  // ── Velocidad (rolling 7 días) ────────────────────────────
  const velocity = useMemo(() => {
    const now = new Date();
    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const recent = rawProdEntries.filter((e) => e.date >= weekAgo);
    if (recent.length === 0) return 0;
    const days = new Set(recent.map((e) => e.date)).size;
    return days > 0 ? Math.round(recent.reduce((s, e) => s + e.quantity, 0) / days) : 0;
  }, [rawProdEntries]);

  // ── Loading ───────────────────────────────────────────────
  if (loading) {
    return (
      <div className="grid grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-1">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={`kpi-sk-${i}`} className="py-2 space-y-1.5">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-6 w-14" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <TooltipProvider delayDuration={200}>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-1">
        <KpiCard
          label="Avance global"
          value={`${avanceGlobal}%`}
          tooltip="% de componentes producidos vs requeridos (acumulado total)"
        />
        <KpiCard label="Stock" value={stock} tooltip="Inventario actual: producido − despachado" />
        <KpiCard
          label="Sin facturar"
          value={formatCLP(uninvoicedValue)}
          tooltip="Valor despachado sin factura — dinero por cobrar"
        />
        <KpiCard
          label="Velocidad"
          value={`${velocity}/día`}
          tooltip="Promedio de componentes por día (últimos 7 días)"
        />
      </div>
    </TooltipProvider>
  );
}
