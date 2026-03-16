"use client";

import { type FilterDef, FilterDropdown } from "@/components/FilterDropdown";
import { KpiCard } from "@/components/KpiCard";
import {
  type AnalyticsPeriod,
  PeriodFilter,
  filterByPeriod,
  getDateRange,
} from "@/components/PeriodFilter";
import { formatCLP } from "@/lib/format";
import type { DispatchEntry, Product, ProductionEntry, Project } from "@premade/types";
import { Label } from "@premade/ui/components/label";
import { Skeleton } from "@premade/ui/components/skeleton";
import { Switch } from "@premade/ui/components/switch";
import { TooltipProvider } from "@premade/ui/components/tooltip";
import { useMemo, useState } from "react";
import type { VariableWithContext } from "../_hooks/useDashboardData";
import type { AnalyticsView } from "./AnalyticsDrawer";

interface Props {
  period: AnalyticsPeriod;
  onPeriodChange: (p: AnalyticsPeriod) => void;
  loading: boolean;
  rawProdEntries: ProductionEntry[];
  rawDispEntries: DispatchEntry[];
  projects: Project[];
  crews: Array<{ id: string; name: string }>;
  flatProducts: Product[];
  effectiveVariables: VariableWithContext[];
  effectiveProducts: Map<string, Product[]>;
  onAnalytics?: (view: AnalyticsView) => void;
}

function getPreviousPeriodEntries<T extends { date: string }>(
  entries: T[],
  period: AnalyticsPeriod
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
  period,
  onPeriodChange,
  loading,
  rawProdEntries,
  rawDispEntries,
  projects,
  crews,
  flatProducts,
  effectiveVariables,
  effectiveProducts,
  onAnalytics,
}: Props) {
  const [showComparison, setShowComparison] = useState(false);
  const [projectFilter, setProjectFilter] = useState("all");
  const [crewFilter, setCrewFilter] = useState("all");

  // ── Filter raw entries by project/crew ────────────────────
  const filteredRawProd = useMemo(() => {
    let entries = rawProdEntries;
    if (projectFilter !== "all") entries = entries.filter((e) => e.projectId === projectFilter);
    if (crewFilter !== "all") entries = entries.filter((e) => e.crewId === crewFilter);
    return entries;
  }, [rawProdEntries, projectFilter, crewFilter]);

  const filteredRawDisp = useMemo(() => {
    let entries = rawDispEntries;
    if (projectFilter !== "all") entries = entries.filter((e) => e.projectId === projectFilter);
    return entries;
  }, [rawDispEntries, projectFilter]);

  // ── Period filter ─────────────────────────────────────────
  const periodProd = useMemo(
    () => filterByPeriod(filteredRawProd, period),
    [filteredRawProd, period]
  );
  const periodDisp = useMemo(
    () => filterByPeriod(filteredRawDisp, period),
    [filteredRawDisp, period]
  );

  // ── Computed KPIs ─────────────────────────────────────────
  const activeProjects = useMemo(() => {
    const filtered =
      projectFilter !== "all" ? projects.filter((p) => p.id === projectFilter) : projects;
    return filtered.filter((p) => p.status === "active");
  }, [projects, projectFilter]);

  const projectCount = projectFilter !== "all" ? 1 : projects.length;

  const filteredProducts = useMemo(() => {
    if (projectFilter === "all") return flatProducts;
    return flatProducts.filter((p) => {
      const prods = effectiveProducts.get(projectFilter);
      return prods?.some((pp) => pp.id === p.id) ?? false;
    });
  }, [flatProducts, projectFilter, effectiveProducts]);

  const typologyCount = filteredProducts.length;
  const totalObjective = filteredProducts.reduce((s, p) => s + p.quantity, 0);
  const totalProd = periodProd.reduce((s, e) => s + e.quantity, 0);
  const totalDisp = periodDisp.reduce((s, e) => s + e.quantity, 0);

  const varPriceMap = useMemo(() => {
    const m = new Map<string, number>();
    const pp = new Map<string, number>();
    for (const [, prods] of effectiveProducts)
      for (const p of prods) if (p.price) pp.set(p.id, p.price);
    for (const v of effectiveVariables) m.set(v.id, v.price ?? pp.get(v.productId) ?? 0);
    return m;
  }, [effectiveVariables, effectiveProducts]);

  const invoicedDisp = periodDisp.filter((e) => e.invoiced);
  const totalInvoicedQty = invoicedDisp.reduce((s, e) => s + e.quantity, 0);
  const totalInvoicedValue = invoicedDisp.reduce(
    (s, e) => s + e.quantity * (varPriceMap.get(e.variableId) ?? 0),
    0
  );
  const totalDispValue = periodDisp.reduce(
    (s, e) => s + e.quantity * (varPriceMap.get(e.variableId) ?? 0),
    0
  );

  const totalFabCost = useMemo(() => {
    let total = 0;
    const prodsToCheck =
      projectFilter !== "all"
        ? new Map([[projectFilter, effectiveProducts.get(projectFilter) ?? []]])
        : effectiveProducts;
    for (const [projectId, products] of prodsToCheck) {
      for (const product of products) {
        const pVars = effectiveVariables.filter(
          (v) => v.productId === product.id && v.projectId === projectId
        );
        total +=
          (product.costPerM2 ?? 0) *
          pVars.reduce((s, v) => s + (v.m2 ?? 0) * v.requiredPerUnit, 0) *
          product.quantity;
      }
    }
    return total;
  }, [effectiveProducts, effectiveVariables, projectFilter]);

  const { totalCasasFab, totalCasasObj } = useMemo(() => {
    const prodByVar = new Map<string, number>();
    for (const e of periodProd)
      prodByVar.set(e.variableId, (prodByVar.get(e.variableId) ?? 0) + e.quantity);
    let fab = 0;
    let obj = 0;
    const prodsToCheck =
      projectFilter !== "all"
        ? new Map([[projectFilter, effectiveProducts.get(projectFilter) ?? []]])
        : effectiveProducts;
    for (const [projectId, products] of prodsToCheck) {
      for (const product of products) {
        const pVars = effectiveVariables.filter(
          (v) => v.projectId === projectId && v.productId === product.id
        );
        if (pVars.length === 0) continue;
        let minCasas = Number.POSITIVE_INFINITY;
        for (const v of pVars) {
          const produced = prodByVar.get(v.id) ?? 0;
          minCasas = Math.min(
            minCasas,
            v.requiredPerUnit > 0 ? Math.floor(produced / v.requiredPerUnit) : 0
          );
        }
        if (minCasas === Number.POSITIVE_INFINITY) minCasas = 0;
        fab += minCasas;
        obj += product.quantity;
      }
    }
    return { totalCasasFab: fab, totalCasasObj: obj };
  }, [periodProd, effectiveProducts, effectiveVariables, projectFilter]);

  // ── Comparison ────────────────────────────────────────────
  const prevProd = useMemo(
    () => getPreviousPeriodEntries(filteredRawProd, period),
    [filteredRawProd, period]
  );
  const prevDisp = useMemo(
    () => getPreviousPeriodEntries(filteredRawDisp, period),
    [filteredRawDisp, period]
  );
  const prevTotalProd = prevProd.reduce((s, e) => s + e.quantity, 0);
  const prevTotalDisp = prevDisp.reduce((s, e) => s + e.quantity, 0);
  const prevStock = prevTotalProd - prevTotalDisp;
  const changeProd = calcChange(totalProd, prevTotalProd);
  const changeDisp = calcChange(totalDisp, prevTotalDisp);
  const changeStock = calcChange(totalProd - totalDisp, prevStock);

  // ── Filter definitions ────────────────────────────────────
  const filterDefs = useMemo<FilterDef[]>(
    () => [
      {
        key: "project",
        value: projectFilter,
        onChange: (v: string) => {
          setProjectFilter(v);
          setCrewFilter("all");
        },
        placeholder: "Proyecto",
        allLabel: "Todos los proyectos",
        options: projects.map((p) => ({ id: p.id, label: p.name })),
      },
      ...(crews.length > 0
        ? [
            {
              key: "crew",
              value: crewFilter,
              onChange: setCrewFilter,
              placeholder: "Cuadrilla",
              allLabel: "Todas las cuadrillas",
              options: crews.map((c) => ({ id: c.id, label: c.name })),
            },
          ]
        : []),
    ],
    [projects, crews, projectFilter, crewFilter]
  );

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
        <div className="flex items-center gap-3">
          {period !== "all" && (
            <div className="flex items-center gap-2">
              <Switch id="compare" checked={showComparison} onCheckedChange={setShowComparison} />
              <Label
                htmlFor="compare"
                className="text-[10px] font-medium text-gray-500 cursor-pointer"
              >
                Comparar
              </Label>
            </div>
          )}
          <FilterDropdown filters={filterDefs} />
        </div>
      </div>
      <TooltipProvider delayDuration={200}>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-1">
          <KpiCard
            label="Proyectos"
            value={projectCount}
            tooltip={`${activeProjects.length} activos de ${projectCount} totales`}
            onClick={onAnalytics ? () => onAnalytics("projects") : undefined}
          />
          <KpiCard
            label="Componentes fabricados"
            value={totalProd}
            tooltip="Total de componentes producidos en el periodo"
            change={changeProd}
            showChange={showComparison}
            onClick={onAnalytics ? () => onAnalytics("production") : undefined}
          />
          <KpiCard
            label="Componentes despachados"
            value={totalDisp}
            tooltip="Total de componentes despachados en el periodo"
            change={changeDisp}
            showChange={showComparison}
          />
          <KpiCard
            label="Stock"
            value={totalProd - totalDisp}
            tooltip="Fabricados − Despachados"
            change={changeStock}
            showChange={showComparison}
          />
          <KpiCard
            label="Tipologías"
            value={typologyCount}
            tooltip={`Objetivo total: ${totalObjective} unidades`}
            onClick={onAnalytics ? () => onAnalytics("products") : undefined}
          />
          <KpiCard
            label="Costo fabricación"
            value={formatCLP(totalFabCost)}
            tooltip="Σ costo componentes × cantidad producida"
          />
          <KpiCard
            label="Facturado"
            value={formatCLP(totalInvoicedValue)}
            tooltip={`${totalInvoicedQty} componentes facturados`}
          />
          <KpiCard
            label="Valor despachos"
            value={formatCLP(totalDispValue)}
            tooltip="Total despachos (con precio unitario)"
          />
          {totalCasasObj > 0 && (
            <KpiCard
              label="Tipologías fabricadas"
              value={`${totalCasasFab} / ${totalCasasObj}`}
              tooltip={`${Math.round((totalCasasFab / totalCasasObj) * 100)}% completado`}
            />
          )}
        </div>
      </TooltipProvider>
    </>
  );
}
