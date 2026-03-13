"use client";

import { exportToCsv } from "@/lib/csv-export";
import { callFunction } from "@/lib/firebase/functions";
import { formatCLP } from "@/lib/format";
import { useCrewStore } from "@/stores/crew-store";
import { useDispatchStore } from "@/stores/dispatch-store";
import { useProductionStore } from "@/stores/production-store";
import { useProjectStore } from "@/stores/project-store";
import type { Product, Variable } from "@premade/types";
import { Button } from "@premade/ui/components/button";
import { Card, CardContent } from "@premade/ui/components/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@premade/ui/components/select";
import { Skeleton } from "@premade/ui/components/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@premade/ui/components/table";
import { IconDownload, IconReport } from "@tabler/icons-react";
import {
  endOfMonth,
  endOfWeek,
  format,
  isWithinInterval,
  parseISO,
  startOfMonth,
  startOfWeek,
  subMonths,
  subWeeks,
} from "date-fns";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

type ReportPeriod = "this-week" | "last-week" | "this-month" | "last-month" | "last-3-months";

function periodToRange(period: ReportPeriod): { start: Date; end: Date } {
  const now = new Date();
  switch (period) {
    case "this-week":
      return { start: startOfWeek(now, { weekStartsOn: 1 }), end: now };
    case "last-week": {
      const lw = subWeeks(now, 1);
      return {
        start: startOfWeek(lw, { weekStartsOn: 1 }),
        end: endOfWeek(lw, { weekStartsOn: 1 }),
      };
    }
    case "this-month":
      return { start: startOfMonth(now), end: now };
    case "last-month": {
      const lm = subMonths(now, 1);
      return { start: startOfMonth(lm), end: endOfMonth(lm) };
    }
    case "last-3-months":
      return { start: startOfMonth(subMonths(now, 2)), end: now };
  }
}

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

  const [period, setPeriod] = useState<ReportPeriod>("this-month");
  const [projectFilter, setProjectFilter] = useState<string>("all");
  const [variableMap, setVariableMap] = useState<
    Record<string, { name: string; price: number; m2: number }>
  >({});
  const [, setProductMap] = useState<Record<string, string>>({});

  useEffect(() => {
    fetchProjects();
    fetchCrews();
    fetchProd();
    fetchDisp();
  }, [fetchProjects, fetchCrews, fetchProd, fetchDisp]);

  const loadMaps = useCallback(async () => {
    const projectIds = [
      ...new Set([...prodEntries.map((e) => e.projectId), ...dispEntries.map((e) => e.projectId)]),
    ];
    const pMap: Record<string, string> = {};
    const vMap: Record<string, { name: string; price: number; m2: number }> = {};
    try {
      const productResults = await Promise.all(
        projectIds.map((pid) =>
          callFunction<Product[]>("getProductsByProjectFn", { projectId: pid }).then((r) => ({
            projectId: pid,
            products: r.data ?? [],
          }))
        )
      );
      const varRequests: Array<{ projectId: string; productId: string }> = [];
      for (const { projectId, products } of productResults) {
        for (const p of products) {
          pMap[p.id] = p.name;
          varRequests.push({ projectId, productId: p.id });
        }
      }
      const varResults = await Promise.all(
        varRequests.map((req) =>
          callFunction<Variable[]>("getVariablesByProductFn", req).then((r) => r.data ?? [])
        )
      );
      for (const vars of varResults) {
        for (const v of vars) vMap[v.id] = { name: v.name, price: v.price ?? 0, m2: v.m2 ?? 0 };
      }
    } catch {
      /* silent */
    }
    setProductMap(pMap);
    setVariableMap(vMap);
  }, [prodEntries, dispEntries]);

  useEffect(() => {
    if (prodEntries.length > 0 || dispEntries.length > 0) loadMaps();
  }, [prodEntries.length, dispEntries.length, loadMaps]);

  const range = useMemo(() => periodToRange(period), [period]);

  const filteredProd = useMemo(() => {
    return prodEntries.filter((e) => {
      if (projectFilter !== "all" && e.projectId !== projectFilter) return false;
      try {
        return isWithinInterval(parseISO(e.date), range);
      } catch {
        return false;
      }
    });
  }, [prodEntries, projectFilter, range]);

  const filteredDisp = useMemo(() => {
    return dispEntries.filter((e) => {
      if (projectFilter !== "all" && e.projectId !== projectFilter) return false;
      try {
        return isWithinInterval(parseISO(e.date), range);
      } catch {
        return false;
      }
    });
  }, [dispEntries, projectFilter, range]);

  const projectNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const p of projects) map[p.id] = p.name;
    return map;
  }, [projects]);

  const crewNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const c of crews) map[c.id] = c.name;
    return map;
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
    let dispValue = 0;
    for (const e of filteredDisp) {
      const v = variableMap[e.variableId];
      if (v) dispValue += e.quantity * v.price;
    }
    return {
      totalProd,
      totalDisp,
      stock: totalProd - totalDisp,
      m2Prod: Math.round(m2Prod * 10) / 10,
      prodValue,
      dispValue,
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

  function handleExport() {
    exportToCsv(
      `reporte-${period}`,
      ["Tipo", "Fecha", "Proyecto", "Cuadrilla", "Variable", "Cantidad", "Valor"],
      [
        ...filteredProd.map((e) => [
          "Producción",
          e.date,
          projectNameMap[e.projectId] ?? e.projectId,
          crewNameMap[e.crewId] ?? "",
          variableMap[e.variableId]?.name ?? e.variableId,
          String(e.quantity),
          String(e.quantity * (variableMap[e.variableId]?.price ?? 0)),
        ]),
        ...filteredDisp.map((e) => [
          "Despacho",
          e.date,
          projectNameMap[e.projectId] ?? e.projectId,
          "",
          variableMap[e.variableId]?.name ?? e.variableId,
          String(e.quantity),
          String(e.quantity * (variableMap[e.variableId]?.price ?? 0)),
        ]),
      ]
    );
  }

  const loading = prodLoading || dispLoading;

  if (loading && prodEntries.length === 0) {
    return (
      <div>
        <Skeleton className="h-8 w-40 mb-6" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          {Array.from({ length: 4 }).map((_, i) => (
            <Card key={`sk-${i}`}>
              <CardContent className="pt-4 space-y-2">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-8 w-16" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-medium tracking-tight">Reportes</h1>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleExport} className="cursor-pointer">
            <IconDownload className="size-4 mr-1.5" />
            Exportar CSV
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Select value={period} onValueChange={(v) => setPeriod(v as ReportPeriod)}>
          <SelectTrigger variant="gris" className="w-[14rem]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="this-week">Esta semana</SelectItem>
            <SelectItem value="last-week">Semana pasada</SelectItem>
            <SelectItem value="this-month">Este mes</SelectItem>
            <SelectItem value="last-month">Mes pasado</SelectItem>
            <SelectItem value="last-3-months">Últimos 3 meses</SelectItem>
          </SelectContent>
        </Select>
        <Select value={projectFilter} onValueChange={setProjectFilter}>
          <SelectTrigger variant="gris" className="w-[14rem]">
            <SelectValue placeholder="Proyecto" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos los proyectos</SelectItem>
            {projects.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-4">
            <p className="text-sm text-gray-500 font-medium">Producidos</p>
            <span className="text-2xl font-medium">{kpis.totalProd}</span>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="text-sm text-gray-500 font-medium">Despachados</p>
            <span className="text-2xl font-medium">{kpis.totalDisp}</span>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="text-sm text-gray-500 font-medium">Stock</p>
            <span className="text-2xl font-medium">{kpis.stock}</span>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="text-sm text-gray-500 font-medium">Valor producido</p>
            <span className="text-2xl font-medium">{formatCLP(kpis.prodValue)}</span>
          </CardContent>
        </Card>
      </div>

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
                tickFormatter={(v) => {
                  try {
                    return format(parseISO(v), "dd/MM");
                  } catch {
                    return v;
                  }
                }}
              />
              <YAxis tick={{ fontSize: 10, fill: "#999" }} tickLine={false} axisLine={false} />
              <Tooltip
                content={({ active, payload, label }) => {
                  if (!active || !payload) return null;
                  return (
                    <div className="bg-white border border-gray-100 rounded-lg shadow-lg px-3 py-2">
                      <p className="text-xs font-medium text-gray-700 mb-1">{label}</p>
                      {payload.map((entry) => (
                        <div
                          key={entry.dataKey as string}
                          className="flex items-center gap-2 text-xs font-medium"
                        >
                          <span
                            className="w-1.5 h-1.5 rounded-full"
                            style={{ backgroundColor: entry.color }}
                          />
                          <span className="text-gray-500">{entry.name}</span>
                          <span className="text-gray-900 ml-auto">{entry.value}</span>
                        </div>
                      ))}
                    </div>
                  );
                }}
              />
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
                <TableRow className="bg-gris rounded-xl">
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
                <TableRow className="bg-gris rounded-xl">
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
