"use client";

import { ChartTooltip } from "@/components/ChartTooltip";
import type { FilterDef } from "@/components/FilterDropdown";
import { FilterDropdown, FilterTags } from "@/components/FilterDropdown";
import { KpiCard } from "@/components/KpiCard";
import { PageSkeleton } from "@/components/PageSkeleton";
import { type AnalyticsPeriod, PeriodFilter, filterByPeriod } from "@/components/PeriodFilter";
import { formatCLP, formatDateShort } from "@/lib/format";
import { useProductVariableMaps } from "@/lib/hooks/useProductVariableMaps";
import { useCrewStore } from "@/stores/crew-store";
import { useDispatchStore } from "@/stores/dispatch-store";
import { useProductionStore } from "@/stores/production-store";
import { useProjectStore } from "@/stores/project-store";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@premade/ui/components/table";
import { TooltipProvider } from "@premade/ui/components/tooltip";
import { IconReport } from "@tabler/icons-react";
import { useEffect, useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export default function ReportesPage() {
  const {
    entries: prodEntries,
    loading: prodLoading,
    fetchEntries: fetchProd,
  } = useProductionStore();
  const {
    entries: dispEntries,
    loading: dispLoading,
    fetchEntries: fetchDisp,
  } = useDispatchStore();
  const { projects, fetchProjects } = useProjectStore();
  const { crews, fetchCrews } = useCrewStore();

  const [period, setPeriod] = useState<AnalyticsPeriod>("this-month");
  const [projectFilter, setProjectFilter] = useState("all");

  useEffect(() => {
    fetchProjects();
    fetchCrews();
    fetchProd();
    fetchDisp();
  }, [fetchProjects, fetchCrews, fetchProd, fetchDisp]);

  const entryProjectIds = useMemo(
    () => [
      ...new Set([...prodEntries.map((e) => e.projectId), ...dispEntries.map((e) => e.projectId)]),
    ],
    [prodEntries, dispEntries]
  );
  const {
    variableMap: rawVarMap,
    variablePriceMap,
    variableM2Map,
  } = useProductVariableMaps(entryProjectIds);

  const variableMap = useMemo(() => {
    const m: Record<string, { name: string; price: number; m2: number }> = {};
    for (const [id, name] of Object.entries(rawVarMap)) {
      m[id] = { name, price: variablePriceMap[id] ?? 0, m2: variableM2Map[id] ?? 0 };
    }
    return m;
  }, [rawVarMap, variablePriceMap, variableM2Map]);

  const filteredProd = useMemo(() => {
    let entries = filterByPeriod(prodEntries, period);
    if (projectFilter !== "all") entries = entries.filter((e) => e.projectId === projectFilter);
    return entries;
  }, [prodEntries, period, projectFilter]);

  const filteredDisp = useMemo(() => {
    let entries = filterByPeriod(dispEntries, period);
    if (projectFilter !== "all") entries = entries.filter((e) => e.projectId === projectFilter);
    return entries;
  }, [dispEntries, period, projectFilter]);

  const projectNameMap = useMemo(() => {
    const m: Record<string, string> = {};
    for (const p of projects) m[p.id] = p.name;
    return m;
  }, [projects]);
  const crewNameMap = useMemo(() => {
    const m: Record<string, string> = {};
    for (const c of crews) m[c.id] = c.name;
    return m;
  }, [crews]);

  const kpis = useMemo(() => {
    const totalProd = filteredProd.reduce((s, e) => s + e.quantity, 0);
    const totalDisp = filteredDisp.reduce((s, e) => s + e.quantity, 0);
    let m2Prod = 0;
    let prodValue = 0;
    for (const e of filteredProd) {
      const v = variableMap[e.variableId];
      if (v) {
        m2Prod += e.quantity * v.m2;
        prodValue += e.quantity * v.price;
      }
    }
    return {
      totalProd,
      totalDisp,
      stock: totalProd - totalDisp,
      m2Prod: Math.round(m2Prod * 10) / 10,
      prodValue,
    };
  }, [filteredProd, filteredDisp, variableMap]);

  const prodByProject = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of filteredProd) map.set(e.projectId, (map.get(e.projectId) ?? 0) + e.quantity);
    return [...map.entries()]
      .map(([id, qty]) => ({ project: projectNameMap[id] ?? id, cantidad: qty }))
      .sort((a, b) => b.cantidad - a.cantidad);
  }, [filteredProd, projectNameMap]);

  const prodByCrew = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of filteredProd) map.set(e.crewId, (map.get(e.crewId) ?? 0) + e.quantity);
    return [...map.entries()]
      .map(([id, qty]) => ({ cuadrilla: crewNameMap[id] ?? id, cantidad: qty }))
      .sort((a, b) => b.cantidad - a.cantidad);
  }, [filteredProd, crewNameMap]);

  const dailyData = useMemo(() => {
    const map = new Map<string, { produccion: number; despacho: number }>();
    for (const e of filteredProd) {
      const v = map.get(e.date) ?? { produccion: 0, despacho: 0 };
      v.produccion += e.quantity;
      map.set(e.date, v);
    }
    for (const e of filteredDisp) {
      const v = map.get(e.date) ?? { produccion: 0, despacho: 0 };
      v.despacho += e.quantity;
      map.set(e.date, v);
    }
    return [...map.entries()]
      .map(([date, vals]) => ({ date, ...vals }))
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [filteredProd, filteredDisp]);

  const loading = prodLoading || dispLoading;
  if (loading && prodEntries.length === 0) return <PageSkeleton showTitle kpiCount={4} />;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight">Reportes</h1>
      </div>

      <div className="flex items-center justify-between">
        <PeriodFilter period={period} onPeriodChange={setPeriod} />
        <FilterDropdown
          filters={
            [
              {
                key: "project",
                value: projectFilter,
                onChange: setProjectFilter,
                placeholder: "Proyecto",
                allLabel: "Todos los proyectos",
                options: projects.map((p) => ({ id: p.id, label: p.name })),
              },
            ] satisfies FilterDef[]
          }
        />
      </div>

      <FilterTags
        filters={
          [
            {
              key: "project",
              value: projectFilter,
              onChange: setProjectFilter,
              placeholder: "Proyecto",
              allLabel: "Todos los proyectos",
              options: projects.map((p) => ({ id: p.id, label: p.name })),
            },
          ] satisfies FilterDef[]
        }
      />

      <TooltipProvider delayDuration={200}>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-1">
          <KpiCard
            label="Producidos"
            value={kpis.totalProd}
            tooltip="Componentes producidos en el periodo"
          />
          <KpiCard
            label="Despachados"
            value={kpis.totalDisp}
            tooltip="Componentes despachados en el periodo"
          />
          <KpiCard label="Stock" value={kpis.stock} tooltip="Fabricados − Despachados" />
          <KpiCard
            label="Valor producido"
            value={formatCLP(kpis.prodValue)}
            tooltip="Valor total de producción"
          />
        </div>
      </TooltipProvider>

      {dailyData.length > 0 && (
        <div>
          <p className="text-sm font-medium text-gray-500 mb-2">Producción vs Despacho diario</p>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={dailyData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
              <XAxis
                dataKey="date"
                tick={{ fontSize: 10, fill: "#999" }}
                tickLine={false}
                axisLine={false}
                tickFormatter={formatDateShort}
              />
              <YAxis tick={{ fontSize: 10, fill: "#999" }} tickLine={false} axisLine={false} />
              <Tooltip content={<ChartTooltip />} />
              <Bar dataKey="produccion" fill="#333" radius={[4, 4, 0, 0]} name="Producción" />
              <Bar dataKey="despacho" fill="#d1d5db" radius={[4, 4, 0, 0]} name="Despacho" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {prodByProject.length > 0 && (
          <div>
            <p className="text-sm font-medium text-gray-500 mb-2">Producción por proyecto</p>
            <Table>
              <TableHeader>
                <TableRow className="bg-gris rounded-t-2xl">
                  <TableHead>Proyecto</TableHead>
                  <TableHead className="text-right">Cantidad</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {prodByProject.map((row) => (
                  <TableRow key={row.project} className="bg-white hover:bg-gray-100/50">
                    <TableCell className="font-medium">{row.project}</TableCell>
                    <TableCell className="font-medium text-right">{row.cantidad}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
        {prodByCrew.length > 0 && (
          <div>
            <p className="text-sm font-medium text-gray-500 mb-2">Producción por cuadrilla</p>
            <Table>
              <TableHeader>
                <TableRow className="bg-gris rounded-t-2xl">
                  <TableHead>Cuadrilla</TableHead>
                  <TableHead className="text-right">Cantidad</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {prodByCrew.map((row) => (
                  <TableRow key={row.cuadrilla} className="bg-white hover:bg-gray-100/50">
                    <TableCell className="font-medium">{row.cuadrilla}</TableCell>
                    <TableCell className="font-medium text-right">{row.cantidad}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      {filteredProd.length === 0 && filteredDisp.length === 0 && (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="rounded-full bg-gris p-4 mb-4">
            <IconReport className="size-8 text-gray-400" />
          </div>
          <h3 className="text-lg font-medium mb-1">Sin datos para este periodo</h3>
          <p className="text-sm text-gray-500 max-w-[20rem]">
            Cambia el periodo o proyecto para ver reportes
          </p>
        </div>
      )}
    </div>
  );
}
