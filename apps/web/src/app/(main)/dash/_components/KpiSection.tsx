"use client";

import { KpiCard } from "@/components/KpiCard";
import { useCountUp, useInView } from "@/lib/hooks/useCountUp";
import type { DispatchEntry, ProductionEntry, Project } from "@premade/types";
import { Skeleton } from "@premade/ui/components/skeleton";
import {
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
  Tooltip as UiTooltip,
} from "@premade/ui/components/tooltip";
import { format } from "date-fns";
import { useMemo } from "react";
import type { VariableWithContext } from "../_hooks/useDashboardData";

interface Props {
  loading: boolean;
  rawProdEntries: ProductionEntry[];
  rawDispEntries: DispatchEntry[];
  projects: Project[];
  effectiveVariables: VariableWithContext[];
  crewMap: Map<string, string>;
  workTypeMap: Map<string, string>;
}

export function KpiSection({
  loading,
  rawProdEntries,
  rawDispEntries,
  projects,
  effectiveVariables,
  crewMap,
  workTypeMap,
}: Props) {
  const today = format(new Date(), "yyyy-MM-dd");

  // ── m² map ────────────────────────────────────────────────
  const varM2Map = useMemo(() => {
    const m = new Map<string, number>();
    for (const v of effectiveVariables) m.set(v.id, v.m2 ?? 0);
    return m;
  }, [effectiveVariables]);

  // ── Work type map per variable ────────────────────────────
  const varWtMap = useMemo(
    () => new Map(effectiveVariables.map((v) => [v.id, v.workTypeIds ?? []])),
    [effectiveVariables]
  );

  // ── Project map ───────────────────────────────────────────
  const projectMap = useMemo(() => new Map(projects.map((p) => [p.id, p.name])), [projects]);

  // ── Today entries ─────────────────────────────────────────
  const todayProd = useMemo(
    () => rawProdEntries.filter((e) => e.date === today),
    [rawProdEntries, today]
  );
  const todayDisp = useMemo(
    () => rawDispEntries.filter((e) => e.date === today),
    [rawDispEntries, today]
  );

  // ── KPI 1: Producido hoy ──────────────────────────────────
  const producidoHoy = useMemo(() => todayProd.reduce((s, e) => s + e.quantity, 0), [todayProd]);
  const prodByTypology = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of todayProd) {
      const pName = projectMap.get(e.projectId) ?? "Sin proyecto";
      m.set(pName, (m.get(pName) ?? 0) + e.quantity);
    }
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [todayProd, projectMap]);

  // ── KPI 2: m² trabajados hoy ──────────────────────────────
  const m2Hoy = useMemo(
    () =>
      Math.round(
        todayProd.reduce((s, e) => s + e.quantity * (varM2Map.get(e.variableId) ?? 0), 0) * 100
      ) / 100,
    [todayProd, varM2Map]
  );
  const m2ByWorkType = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of todayProd) {
      const m2 = varM2Map.get(e.variableId) ?? 0;
      if (m2 === 0) continue;
      const wtIds = varWtMap.get(e.variableId) ?? [];
      if (wtIds.length === 0) {
        const key = e.workTypeId || "sin-tipo";
        const name = workTypeMap.get(key) ?? "Sin tipo";
        m.set(name, (m.get(name) ?? 0) + e.quantity * m2);
      } else {
        for (const wtId of wtIds) {
          const name = workTypeMap.get(wtId) ?? "Sin tipo";
          m.set(name, (m.get(name) ?? 0) + e.quantity * m2);
        }
      }
    }
    return [...m.entries()]
      .map(([name, val]) => [name, Math.round(val * 100) / 100] as const)
      .sort((a, b) => b[1] - a[1]);
  }, [todayProd, varM2Map, varWtMap, workTypeMap]);

  // ── KPI 3: Despachado hoy ─────────────────────────────────
  const despachadoHoy = useMemo(() => todayDisp.reduce((s, e) => s + e.quantity, 0), [todayDisp]);
  const dispByProject = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of todayDisp) {
      const pName = projectMap.get(e.projectId) ?? "Sin proyecto";
      m.set(pName, (m.get(pName) ?? 0) + e.quantity);
    }
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [todayDisp, projectMap]);

  // ── Cuadrillas hoy ────────────────────────────────────────
  const crewData = useMemo(() => {
    const map = new Map<
      string,
      { components: number; m2: number; byWt: Map<string, { qty: number; m2: number }> }
    >();
    for (const e of todayProd) {
      const cur = map.get(e.crewId) ?? { components: 0, m2: 0, byWt: new Map() };
      const m2 = varM2Map.get(e.variableId) ?? 0;
      cur.components += e.quantity;
      cur.m2 += e.quantity * m2;

      // breakdown by work type
      const wtIds = varWtMap.get(e.variableId) ?? [];
      const resolvedIds = wtIds.length > 0 ? wtIds : [e.workTypeId || "sin-tipo"];
      for (const wtId of resolvedIds) {
        const wtCur = cur.byWt.get(wtId) ?? { qty: 0, m2: 0 };
        wtCur.qty += e.quantity;
        wtCur.m2 += e.quantity * m2;
        cur.byWt.set(wtId, wtCur);
      }
      map.set(e.crewId, cur);
    }
    return [...map.entries()]
      .map(([id, v]) => ({
        name: crewMap.get(id) ?? "Sin cuadrilla",
        components: v.components,
        m2: Math.round(v.m2 * 100) / 100,
        byWt: [...v.byWt.entries()]
          .map(([wtId, d]) => ({
            name: workTypeMap.get(wtId) ?? "Sin tipo",
            qty: d.qty,
            m2: Math.round(d.m2 * 100) / 100,
          }))
          .sort((a, b) => b.m2 - a.m2),
      }))
      .sort((a, b) => b.m2 - a.m2);
  }, [todayProd, crewMap, varM2Map, varWtMap, workTypeMap]);

  // ── Animated values ───────────────────────────────────────
  const { ref, inView } = useInView(0.3);
  const animProducido = useCountUp(producidoHoy, 900, inView);
  const animM2 = useCountUp(m2Hoy, 900, inView);
  const animDespachado = useCountUp(despachadoHoy, 900, inView);

  // ── Loading ───────────────────────────────────────────────
  if (loading) {
    return (
      <div className="grid grid-cols-4 gap-x-6 gap-y-1">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={`kpi-sk-${i}`} className="py-2 space-y-1.5">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-6 w-14" />
          </div>
        ))}
      </div>
    );
  }

  const prodTooltip =
    prodByTypology.length > 0 ? (
      <div className="space-y-0.5">
        <p className="font-medium text-[10px] text-white/70 mb-1">Por proyecto</p>
        {prodByTypology.map(([name, qty]) => (
          <div key={name} className="flex justify-between gap-3">
            <span className="truncate">{name}</span>
            <span className="tabular-nums shrink-0">{qty}</span>
          </div>
        ))}
      </div>
    ) : (
      "Sin producción hoy"
    );

  const m2Tooltip =
    m2ByWorkType.length > 0 ? (
      <div className="space-y-0.5">
        <p className="font-medium text-[10px] text-white/70 mb-1">Por tipo de trabajo</p>
        {m2ByWorkType.map(([name, val]) => (
          <div key={name} className="flex justify-between gap-3">
            <span className="truncate">{name}</span>
            <span className="tabular-nums shrink-0">{val} m²</span>
          </div>
        ))}
      </div>
    ) : (
      "Sin m² hoy"
    );

  const dispTooltip =
    dispByProject.length > 0 ? (
      <div className="space-y-0.5">
        <p className="font-medium text-[10px] text-white/70 mb-1">Por proyecto</p>
        {dispByProject.map(([name, qty]) => (
          <div key={name} className="flex justify-between gap-3">
            <span className="truncate">{name}</span>
            <span className="tabular-nums shrink-0">{qty}</span>
          </div>
        ))}
      </div>
    ) : (
      "Sin despachos hoy"
    );

  return (
    <TooltipProvider delayDuration={200}>
      <div ref={ref} className="grid grid-cols-4 gap-x-6">
        <KpiCard label="Producido hoy" value={animProducido} tooltip={prodTooltip} />
        <KpiCard label="m² trabajados" value={animM2} tooltip={m2Tooltip} />
        <KpiCard label="Despachado hoy" value={animDespachado} tooltip={dispTooltip} />

        {/* 4th slot — Cuadrillas hoy (mini-table with tooltips) */}
        <div className="py-2 px-2">
          <p className="text-sm text-gray-500 tracking-tighter leading-tight font-medium">
            Cuadrillas hoy
          </p>
          {crewData.length > 0 ? (
            <div className="mt-1.5 space-y-1">
              {crewData.map((row) => (
                <UiTooltip key={row.name}>
                  <TooltipTrigger asChild>
                    <div className="flex items-center justify-between text-xs font-medium cursor-default">
                      <span className="truncate">{row.name}</span>
                      <span className="text-gray-500 tabular-nums ml-2 shrink-0">
                        {row.components} · {row.m2} m²
                      </span>
                    </div>
                  </TooltipTrigger>
                  <TooltipContent side="bottom" className="max-w-[14rem] text-[10px]">
                    <div className="space-y-0.5">
                      <p className="font-medium text-[10px] text-white/70 mb-1">
                        Desglose trabajos
                      </p>
                      {row.byWt.map((wt) => (
                        <div key={wt.name} className="flex justify-between gap-3">
                          <span className="truncate">{wt.name}</span>
                          <span className="tabular-nums shrink-0">
                            {wt.qty} · {wt.m2} m²
                          </span>
                        </div>
                      ))}
                    </div>
                  </TooltipContent>
                </UiTooltip>
              ))}
            </div>
          ) : (
            <p className="text-xs text-gray-400 font-medium mt-1">Sin actividad</p>
          )}
        </div>
      </div>
    </TooltipProvider>
  );
}
