"use client";

import { ChartTooltip } from "@/components/ChartTooltip";
import { DataTable } from "@/components/DataTable";
import { type FilterDef, FilterDropdown } from "@/components/FilterDropdown";
import { KpiCard } from "@/components/KpiCard";
import { PageSkeleton } from "@/components/PageSkeleton";
import {
  type AnalyticsPeriod,
  PeriodFilter,
  filterByPeriod,
  getDateRange,
} from "@/components/PeriodFilter";
import { formatCLP, formatDateShort } from "@/lib/format";
import { calculateStock, cumulativeProduction } from "@/lib/kpi-calculations";
import { Label } from "@premade/ui/components/label";
import { Progress } from "@premade/ui/components/progress";
import { Switch } from "@premade/ui/components/switch";
import { TooltipProvider } from "@premade/ui/components/tooltip";
import { IconChartBar } from "@tabler/icons-react";
import type { ColumnDef } from "@tanstack/react-table";
import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useDashboardData } from "../_hooks/useDashboardData";

interface StockRow {
  variableId: string;
  variableName: string;
  produced: number;
  dispatched: number;
  stock: number;
  required: number;
  percentage: number;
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
  return entries.filter(
    (e) =>
      e.date >= prevStart.toISOString().slice(0, 10) && e.date <= prevEnd.toISOString().slice(0, 10)
  );
}

function calcChange(current: number, previous: number): number | null {
  if (previous === 0) return current > 0 ? 1 : null;
  return (current - previous) / previous;
}

export default function KPIsPage() {
  const {
    dataLoading,
    effectiveProjects,
    effectiveCrews,
    effectiveProd,
    effectiveDisp,
    effectiveProducts,
    effectiveVariables,
    flatProducts,
  } = useDashboardData();

  const [period, setPeriod] = useState<AnalyticsPeriod>("30d");
  const [showComparison, setShowComparison] = useState(false);
  const [projectFilter, setProjectFilter] = useState("all");
  const [crewFilter, setCrewFilter] = useState("all");

  // ── Filter entries ────────────────────────────────────────
  const filteredProd = useMemo(() => {
    let entries = effectiveProd;
    if (projectFilter !== "all") entries = entries.filter((e) => e.projectId === projectFilter);
    if (crewFilter !== "all") entries = entries.filter((e) => e.crewId === crewFilter);
    return entries;
  }, [effectiveProd, projectFilter, crewFilter]);

  const filteredDisp = useMemo(() => {
    let entries = effectiveDisp;
    if (projectFilter !== "all") entries = entries.filter((e) => e.projectId === projectFilter);
    return entries;
  }, [effectiveDisp, projectFilter]);

  const periodProd = useMemo(() => filterByPeriod(filteredProd, period), [filteredProd, period]);
  const periodDisp = useMemo(() => filterByPeriod(filteredDisp, period), [filteredDisp, period]);

  // ── KPIs ──────────────────────────────────────────────────
  const totalProd = periodProd.reduce((s, e) => s + e.quantity, 0);
  const totalDisp = periodDisp.reduce((s, e) => s + e.quantity, 0);

  const filteredProductsList = useMemo(() => {
    if (projectFilter === "all") return flatProducts;
    return flatProducts.filter((p) => {
      const prods = effectiveProducts.get(projectFilter);
      return prods?.some((pp) => pp.id === p.id) ?? false;
    });
  }, [flatProducts, projectFilter, effectiveProducts]);

  const filteredVars = useMemo(() => {
    if (projectFilter === "all") return effectiveVariables;
    return effectiveVariables.filter((v) => v.projectId === projectFilter);
  }, [effectiveVariables, projectFilter]);

  const varPriceMap = useMemo(() => {
    const m = new Map<string, number>();
    const pp = new Map<string, number>();
    for (const [, prods] of effectiveProducts)
      for (const p of prods) if (p.price) pp.set(p.id, p.price);
    for (const v of effectiveVariables) m.set(v.id, v.price ?? pp.get(v.productId) ?? 0);
    return m;
  }, [effectiveVariables, effectiveProducts]);

  const productionValue = periodProd.reduce(
    (s, e) => s + e.quantity * (varPriceMap.get(e.variableId) ?? 0),
    0
  );

  const dailyRate = useMemo(() => {
    if (periodProd.length === 0) return 0;
    const uniqueDays = new Set(periodProd.map((e) => e.date));
    const total = periodProd.reduce((s, e) => s + e.quantity, 0);
    return uniqueDays.size > 0 ? Math.round(total / uniqueDays.size) : 0;
  }, [periodProd]);

  const deliveryRate = totalProd === 0 ? 0 : Math.round((totalDisp / totalProd) * 100);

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

  const completionPct = totalCasasObj > 0 ? Math.round((totalCasasFab / totalCasasObj) * 100) : 0;

  // ── Comparison ────────────────────────────────────────────
  const prevProd = useMemo(
    () => getPreviousPeriodEntries(filteredProd, period),
    [filteredProd, period]
  );
  const prevDisp = useMemo(
    () => getPreviousPeriodEntries(filteredDisp, period),
    [filteredDisp, period]
  );
  const prevTotalProd = prevProd.reduce((s, e) => s + e.quantity, 0);
  const prevTotalDisp = prevDisp.reduce((s, e) => s + e.quantity, 0);
  const changeProd = calcChange(totalProd, prevTotalProd);
  const changeDisp = calcChange(totalDisp, prevTotalDisp);
  const changeStock = calcChange(totalProd - totalDisp, prevTotalProd - prevTotalDisp);

  // ── Stock (all-time, project/crew filtered) ───────────────
  const totalHouses = useMemo(() => {
    if (projectFilter !== "all")
      return effectiveProjects.find((p) => p.id === projectFilter)?.totalHouses ?? 0;
    return effectiveProjects.reduce((s, p) => s + (p.totalHouses ?? 0), 0);
  }, [effectiveProjects, projectFilter]);

  const stockData = useMemo(
    () => calculateStock(filteredProd, filteredDisp, filteredVars, totalHouses),
    [filteredProd, filteredDisp, filteredVars, totalHouses]
  );

  // ── Cumulative chart ──────────────────────────────────────
  const cumulativeData = useMemo(() => cumulativeProduction(periodProd), [periodProd]);

  // ── Progress by typology ──────────────────────────────────
  const typologyProgress = useMemo(() => {
    const prodByVar = new Map<string, number>();
    for (const e of filteredProd)
      prodByVar.set(e.variableId, (prodByVar.get(e.variableId) ?? 0) + e.quantity);
    const rows: Array<{ id: string; name: string; pct: number }> = [];
    for (const product of filteredProductsList) {
      const pVars = filteredVars.filter((v) => v.productId === product.id);
      if (pVars.length === 0) {
        rows.push({ id: product.id, name: product.name, pct: 0 });
        continue;
      }
      let totalReq = 0;
      let totalProdQty = 0;
      for (const v of pVars) {
        const req = v.requiredPerUnit * product.quantity;
        totalReq += req;
        totalProdQty += Math.min(prodByVar.get(v.id) ?? 0, req);
      }
      rows.push({
        id: product.id,
        name: product.name,
        pct: totalReq > 0 ? Math.round((totalProdQty / totalReq) * 100) : 0,
      });
    }
    return rows;
  }, [filteredProd, filteredProductsList, filteredVars]);

  // ── Table columns ─────────────────────────────────────────
  const stockColumns = useMemo<ColumnDef<StockRow, unknown>[]>(
    () => [
      { accessorKey: "variableName", header: "Componente" },
      {
        accessorKey: "produced",
        header: "Producido",
        cell: ({ row }) => <span className="text-gray-600">{row.original.produced}</span>,
      },
      {
        accessorKey: "dispatched",
        header: "Despachado",
        cell: ({ row }) => <span className="text-gray-600">{row.original.dispatched}</span>,
      },
      {
        accessorKey: "stock",
        header: "Stock",
        cell: ({ row }) => (
          <span className={row.original.stock < 0 ? "text-red-600 font-medium" : ""}>
            {row.original.stock}
          </span>
        ),
      },
      {
        accessorKey: "required",
        header: "Requerido",
        cell: ({ row }) => <span className="text-gray-600">{row.original.required}</span>,
      },
      {
        accessorKey: "percentage",
        header: "% Avance",
        cell: ({ row }) => (
          <div className="flex items-center gap-2">
            <Progress value={row.original.percentage} className="h-2 w-20" />
            <span className="text-xs font-medium text-gray-500">{row.original.percentage}%</span>
          </div>
        ),
      },
    ],
    []
  );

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
        options: effectiveProjects.map((p) => ({ id: p.id, label: p.name })),
      },
      ...(effectiveCrews.length > 0
        ? [
            {
              key: "crew",
              value: crewFilter,
              onChange: setCrewFilter,
              placeholder: "Cuadrilla",
              allLabel: "Todas las cuadrillas",
              options: effectiveCrews.map((c) => ({ id: c.id, label: c.name })),
            },
          ]
        : []),
    ],
    [effectiveProjects, effectiveCrews, projectFilter, crewFilter]
  );

  if (dataLoading) return <PageSkeleton showTitle kpiCount={8} tableRows={5} />;

  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-bold tracking-tight">KPIs</h1>

      {/* Filters */}
      <div className="flex items-center justify-between">
        <PeriodFilter period={period} onPeriodChange={setPeriod} />
        <div className="flex items-center gap-3">
          {period !== "all" && (
            <div className="flex items-center gap-2">
              <Switch
                id="kpi-compare"
                checked={showComparison}
                onCheckedChange={setShowComparison}
              />
              <Label
                htmlFor="kpi-compare"
                className="text-[10px] font-medium text-gray-500 cursor-pointer"
              >
                Comparar
              </Label>
            </div>
          )}
          <FilterDropdown filters={filterDefs} />
        </div>
      </div>

      {/* KPIs Grid */}
      <TooltipProvider delayDuration={200}>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-1">
          <KpiCard
            label="Componentes fabricados"
            value={totalProd}
            tooltip="Total de componentes producidos"
            change={changeProd}
            showChange={showComparison}
          />
          <KpiCard
            label="Componentes despachados"
            value={totalDisp}
            tooltip="Total de componentes despachados"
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
            label="Valor producido"
            value={formatCLP(productionValue)}
            tooltip="Valor total de componentes producidos"
          />
          {totalCasasObj > 0 && (
            <KpiCard
              label="Tipologías fabricadas"
              value={`${totalCasasFab} / ${totalCasasObj}`}
              tooltip={`${completionPct}% completado`}
            />
          )}
          <KpiCard
            label="% Completado"
            value={`${completionPct}%`}
            tooltip="Porcentaje de avance global"
          />
          <KpiCard
            label="Tasa diaria"
            value={dailyRate}
            tooltip="Promedio de componentes por día"
          />
          <KpiCard
            label="Tasa despacho"
            value={`${deliveryRate}%`}
            tooltip="Porcentaje de producción despachada"
          />
        </div>
      </TooltipProvider>

      {/* Cumulative chart */}
      {cumulativeData.length > 0 &&
        (() => {
          const maxY = Math.max(...cumulativeData.map((d) => d.cumulative), 1);
          const firstDate = cumulativeData[0]?.date || "";
          const lastDate = cumulativeData[cumulativeData.length - 1]?.date || "";
          const xTicks = firstDate === lastDate ? [firstDate] : [firstDate, lastDate];
          return (
            <div className="space-y-3">
              <h2 className="text-xl font-medium">Producción acumulada</h2>
              {/* Full-width breakout */}
              <div className="relative left-1/2 right-1/2 -ml-[50vw] -mr-[50vw] px-4 w-screen">
                <div className="h-[280px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={cumulativeData}
                      margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
                    >
                      <defs>
                        <linearGradient id="kpiCumulGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#a855f7" stopOpacity={0.3} />
                          <stop offset="95%" stopColor="#a855f7" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                      <XAxis
                        dataKey="date"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 11, fill: "#666666" }}
                        ticks={xTicks}
                        interval="preserveStartEnd"
                        tickFormatter={formatDateShort}
                      />
                      <YAxis
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 11, fill: "#666666" }}
                        width={30}
                        domain={[0, Math.ceil(maxY * 1.1)]}
                        tickCount={4}
                        tickFormatter={(v: number) => (v === 0 ? "" : String(v))}
                      />
                      <Tooltip
                        content={<ChartTooltip />}
                        labelFormatter={(label) => formatDateShort(String(label))}
                      />
                      <Area
                        type="monotone"
                        dataKey="cumulative"
                        name="Acumulado"
                        stroke="#a855f7"
                        strokeWidth={2}
                        fill="url(#kpiCumulGrad)"
                        dot={false}
                        activeDot={{ r: 4, fill: "#a855f7" }}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
              {/* Legend */}
              <div className="flex items-center gap-1.5 px-1">
                <span className="size-2 rounded-full bg-purple-500" />
                <span className="text-xs font-medium text-gray-600">Acumulado</span>
              </div>
            </div>
          );
        })()}

      {/* Stock Table */}
      <div>
        <h2 className="text-xl font-medium mb-4">Stock por componente</h2>
        <DataTable
          columns={stockColumns}
          data={stockData}
          showPeriodFilter={false}
          showSearch={false}
          emptyIcon={<IconChartBar className="size-8 text-gray-400" />}
          emptyTitle="Sin componentes registrados"
          emptyDescription="Agrega tipologías y componentes para ver stock"
        />
      </div>

      {/* Progress by typology */}
      {typologyProgress.length > 0 && (
        <div>
          <h2 className="text-xl font-medium mb-4">Progreso por tipología</h2>
          <div className="space-y-3">
            {typologyProgress.map((item) => (
              <div key={item.id} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-gray-600">{item.name}</span>
                  <span className="font-medium text-gray-500">{item.pct}%</span>
                </div>
                <Progress value={item.pct} className="h-2" />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
