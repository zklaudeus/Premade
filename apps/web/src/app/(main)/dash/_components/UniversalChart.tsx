"use client";

import { ChartTooltip } from "@/components/ChartTooltip";
import type { FilterDef } from "@/components/FilterDropdown";
import { FilterDropdown, FilterTags } from "@/components/FilterDropdown";
import { type AnalyticsPeriod, PeriodFilter, filterByPeriod, getDateRange } from "@/components/PeriodFilter";
import { formatDateLong, formatDateShort } from "@/lib/format";
import type { DispatchEntry, ProductionEntry } from "@premade/types";
import { Loader2 } from "lucide-react";
import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
} from "recharts";
import type { TooltipProps } from "recharts";

// ─── Types ──────────────────────────────────────────────────

type Metric = "produccion" | "despachos" | "stock";
type ChartMode = "area" | "bar";

interface FilterOption {
  id: string;
  label: string;
}

interface Props {
  prodEntries: ProductionEntry[];
  dispEntries: DispatchEntry[];
  loading: boolean;
  projectMap: Map<string, string>;
  productMap: Map<string, string>;
  variableMap: Map<string, string>;
  variableCodeMap: Map<string, string>;
  crewMap: Map<string, string>;
  workTypeMap: Map<string, string>;
  /** Set of variableIds with kind === "material" */
  materialVarIds: Set<string>;
}

// ─── Constants ──────────────────────────────────────────────

const METRIC_OPTIONS: FilterOption[] = [
  { id: "produccion", label: "Producción" },
  { id: "despachos", label: "Despachos" },
  { id: "stock", label: "Stock" },
];

const CHART_COLORS: Record<Metric, string> = {
  produccion: "#a855f7",
  despachos: "#38bdf8",
  stock: "#34d399",
};

const METRIC_LABELS: Record<Metric, string> = {
  produccion: "Producción",
  despachos: "Despachos",
  stock: "Stock",
};

// Helper to ensure selected value is always in options (for Tags to show correct label)
function ensureSelectedInOptions(
  options: FilterOption[],
  selectedId: string,
  map: Map<string, string>
): FilterOption[] {
  if (selectedId === "all") return options;
  const exists = options.some((o) => o.id === selectedId);
  if (exists) return options;
  // Add selected value with label from map or ID as fallback
  return [...options, { id: selectedId, label: map.get(selectedId) ?? selectedId }];
}

// ─── Despacho Tooltip (with component/material breakdown) ───

function DespachoTooltip({ active, payload, label }: TooltipProps<number, string>) {
  if (!active || !payload || payload.length === 0) return null;
  const formattedLabel =
    typeof label === "string" && /^\d{4}-\d{2}-\d{2}$/.test(label)
      ? formatDateLong(label)
      : label;
  const row = payload[0]?.payload as
    | { value: number; components: number; materials: number }
    | undefined;
  return (
    <div className="bg-white border border-gray-100 rounded-lg shadow-lg px-3 py-2">
      <p className="text-xs font-medium text-gray-700 mb-1">{formattedLabel}</p>
      <div className="flex items-center gap-2 text-xs font-medium">
        <span className="w-1.5 h-1.5 rounded-full bg-sky-400" />
        <span className="text-gray-500">Despachos</span>
        <span className="text-gray-900 ml-auto">{row?.value?.toLocaleString("es-CL")}</span>
      </div>
      {row && row.materials > 0 && (
        <div className="mt-1 pt-1 border-t border-gray-100 space-y-0.5">
          <div className="flex items-center gap-2 text-[11px] font-medium">
            <span className="w-1 h-1 rounded-full bg-sky-400 ml-0.5" />
            <span className="text-gray-400">Componentes</span>
            <span className="text-gray-600 ml-auto">
              {row.components.toLocaleString("es-CL")}
            </span>
          </div>
          <div className="flex items-center gap-2 text-[11px] font-medium">
            <span className="w-1 h-1 rounded-full bg-sky-300 ml-0.5" />
            <span className="text-gray-400">Materiales</span>
            <span className="text-gray-600 ml-auto">
              {row.materials.toLocaleString("es-CL")}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Component ──────────────────────────────────────────────

export function UniversalChart({
  prodEntries,
  dispEntries,
  loading,
  projectMap,
  productMap,
  variableMap,
  variableCodeMap,
  crewMap,
  workTypeMap,
  materialVarIds,
}: Props) {
  // ─── Filter state ───────────────────────────────────────
  const [period, setPeriod] = useState<AnalyticsPeriod>("30d");
  const [metric, setMetric] = useState<string>("produccion");
  const [projectFilter, setProjectFilter] = useState("all");
  const [productFilter, setProductFilter] = useState("all");
  const [variableFilter, setVariableFilter] = useState("all");
  const [crewFilter, setCrewFilter] = useState("all");
  const [workTypeFilter, setWorkTypeFilter] = useState("all");
  const [chartMode, setChartMode] = useState<ChartMode>("area");

  // ─── Filter options (from maps) ─────────────────────────
  const projectOptions = useMemo<FilterOption[]>(() => {
    const opts = Array.from(projectMap.entries())
      .filter(([, label]) => label)
      .map(([id, label]) => ({ id, label }));
    return ensureSelectedInOptions(opts, projectFilter, projectMap);
  }, [projectMap, projectFilter]);

  const productOptions = useMemo<FilterOption[]>(() => {
    const opts = Array.from(productMap.entries())
      .filter(([, label]) => label)
      .map(([id, label]) => ({ id, label }));
    return ensureSelectedInOptions(opts, productFilter, productMap);
  }, [productMap, productFilter]);

  const variableOptions = useMemo<FilterOption[]>(() => {
    const opts = Array.from(variableMap.entries())
      .filter(([, label]) => label)
      .map(([id, name]) => {
        const code = variableCodeMap.get(id);
        return { id, label: code ? `${name} ${code}` : name };
      });
    // Build a combined map for fallback labels
    const combinedMap = new Map<string, string>();
    for (const [id, name] of variableMap) {
      const code = variableCodeMap.get(id);
      combinedMap.set(id, code ? `${name} ${code}` : name);
    }
    return ensureSelectedInOptions(opts, variableFilter, combinedMap);
  }, [variableMap, variableCodeMap, variableFilter]);

  const crewOptions = useMemo<FilterOption[]>(() => {
    const opts = Array.from(crewMap.entries())
      .filter(([, label]) => label)
      .map(([id, label]) => ({ id, label }));
    return ensureSelectedInOptions(opts, crewFilter, crewMap);
  }, [crewMap, crewFilter]);

  const workTypeOptions = useMemo<FilterOption[]>(() => {
    const opts = Array.from(workTypeMap.entries())
      .filter(([, label]) => label)
      .map(([id, label]) => ({ id, label }));
    return ensureSelectedInOptions(opts, workTypeFilter, workTypeMap);
  }, [workTypeMap, workTypeFilter]);

  // ─── Apply filters to entries ───────────────────────────
  const filteredProd = useMemo(() => {
    let entries = filterByPeriod(prodEntries, period);
    if (projectFilter !== "all") entries = entries.filter((e) => e.projectId === projectFilter);
    if (productFilter !== "all") entries = entries.filter((e) => e.productId === productFilter);
    if (variableFilter !== "all") entries = entries.filter((e) => e.variableId === variableFilter);
    if (crewFilter !== "all") entries = entries.filter((e) => e.crewId === crewFilter);
    if (workTypeFilter !== "all") entries = entries.filter((e) => e.workTypeId === workTypeFilter);
    return entries;
  }, [
    prodEntries,
    period,
    projectFilter,
    productFilter,
    variableFilter,
    crewFilter,
    workTypeFilter,
  ]);

  const filteredDisp = useMemo(() => {
    let entries = filterByPeriod(dispEntries, period);
    if (projectFilter !== "all") entries = entries.filter((e) => e.projectId === projectFilter);
    if (productFilter !== "all") entries = entries.filter((e) => e.productId === productFilter);
    if (variableFilter !== "all") entries = entries.filter((e) => e.variableId === variableFilter);
    return entries;
  }, [dispEntries, period, projectFilter, productFilter, variableFilter]);

  // All-time entries with entity filters only (no period) — for stock calculation
  const allTimeProd = useMemo(() => {
    let entries = prodEntries;
    if (projectFilter !== "all") entries = entries.filter((e) => e.projectId === projectFilter);
    if (productFilter !== "all") entries = entries.filter((e) => e.productId === productFilter);
    if (variableFilter !== "all") entries = entries.filter((e) => e.variableId === variableFilter);
    return entries;
  }, [prodEntries, projectFilter, productFilter, variableFilter]);

  const allTimeDisp = useMemo(() => {
    let entries = dispEntries;
    if (projectFilter !== "all") entries = entries.filter((e) => e.projectId === projectFilter);
    if (productFilter !== "all") entries = entries.filter((e) => e.productId === productFilter);
    if (variableFilter !== "all") entries = entries.filter((e) => e.variableId === variableFilter);
    return entries;
  }, [dispEntries, projectFilter, productFilter, variableFilter]);

  // ─── Build chart data ───────────────────────────────────
  const chartData = useMemo(() => {
    const m = metric as Metric;
    const map = new Map<string, { date: string; value: number }>();

    if (m === "produccion") {
      for (const e of filteredProd) {
        const existing = map.get(e.date) ?? { date: e.date, value: 0 };
        existing.value += e.quantity;
        map.set(e.date, existing);
      }
    } else if (m === "despachos") {
      for (const e of filteredDisp) {
        const existing = map.get(e.date) ?? { date: e.date, value: 0, components: 0, materials: 0 };
        existing.value += e.quantity;
        const ext = existing as { date: string; value: number; components: number; materials: number };
        if (materialVarIds.has(e.variableId)) {
          ext.materials += e.quantity;
        } else {
          ext.components += e.quantity;
        }
        map.set(e.date, existing);
      }
    } else {
      // Stock = all-time cumulative (prod - disp), displayed within selected period
      const { start } = getDateRange(period);
      const startStr = start ? start.toISOString().slice(0, 10) : null;
      const endStr = new Date().toISOString().slice(0, 10);

      const allDates = new Set<string>();
      for (const e of allTimeProd) {
        if (!materialVarIds.has(e.variableId)) allDates.add(e.date);
      }
      for (const e of allTimeDisp) {
        if (!materialVarIds.has(e.variableId)) allDates.add(e.date);
      }
      const prodByDate = new Map<string, number>();
      const dispByDate = new Map<string, number>();
      for (const e of allTimeProd) {
        if (materialVarIds.has(e.variableId)) continue;
        prodByDate.set(e.date, (prodByDate.get(e.date) ?? 0) + e.quantity);
      }
      for (const e of allTimeDisp) {
        if (materialVarIds.has(e.variableId)) continue;
        dispByDate.set(e.date, (dispByDate.get(e.date) ?? 0) + e.quantity);
      }

      const sortedDates = Array.from(allDates).sort();
      let cumulProd = 0;
      let cumulDisp = 0;
      for (const date of sortedDates) {
        cumulProd += prodByDate.get(date) ?? 0;
        cumulDisp += dispByDate.get(date) ?? 0;
        // Only include dates within the selected period for display
        if (startStr && date < startStr) continue;
        if (date > endStr) continue;
        map.set(date, { date, value: Math.max(0, cumulProd - cumulDisp) });
      }
    }

    return Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date));
  }, [metric, filteredProd, filteredDisp, materialVarIds, allTimeProd, allTimeDisp, period]);

  // ─── Filter definitions ─────────────────────────────────
  const filters: FilterDef[] = useMemo(
    () => [
      {
        key: "metric",
        value: metric,
        onChange: setMetric,
        placeholder: "Métrica",
        allLabel: "Producción",
        options: METRIC_OPTIONS,
      },
      ...(projectOptions.length > 0
        ? [
            {
              key: "project",
              value: projectFilter,
              onChange: setProjectFilter,
              placeholder: "Proyecto",
              allLabel: "Todos los proyectos",
              options: projectOptions,
            },
          ]
        : []),
      ...(productOptions.length > 0
        ? [
            {
              key: "product",
              value: productFilter,
              onChange: setProductFilter,
              placeholder: "Tipología",
              allLabel: "Todas las tipologías",
              options: productOptions,
            },
          ]
        : []),
      ...(variableOptions.length > 0
        ? [
            {
              key: "variable",
              value: variableFilter,
              onChange: setVariableFilter,
              placeholder: "Componente",
              allLabel: "Todos los componentes",
              options: variableOptions,
            },
          ]
        : []),
      ...(crewOptions.length > 0 && metric === "produccion"
        ? [
            {
              key: "crew",
              value: crewFilter,
              onChange: setCrewFilter,
              placeholder: "Cuadrilla",
              allLabel: "Todas las cuadrillas",
              options: crewOptions,
            },
          ]
        : []),
      ...(workTypeOptions.length > 0 && metric === "produccion"
        ? [
            {
              key: "workType",
              value: workTypeFilter,
              onChange: setWorkTypeFilter,
              placeholder: "Tipo de trabajo",
              allLabel: "Todos los tipos",
              options: workTypeOptions,
            },
          ]
        : []),
    ],
    [
      metric,
      projectFilter,
      productFilter,
      variableFilter,
      crewFilter,
      workTypeFilter,
      projectOptions,
      productOptions,
      variableOptions,
      crewOptions,
      workTypeOptions,
    ]
  );

  // Exclude metric from tags display
  const tagFilters = useMemo(() => filters.filter((f) => f.key !== "metric"), [filters]);

  const color = CHART_COLORS[(metric as Metric) || "produccion"];
  const metricLabel = METRIC_LABELS[(metric as Metric) || "produccion"];

  // ─── Loading ────────────────────────────────────────────
  if (loading) {
    return (
      <div className="h-[280px] flex items-center justify-center bg-gris rounded-lg">
        <Loader2 className="h-6 w-6 animate-spin text-gray-400" />
      </div>
    );
  }

  const firstDate = chartData[0]?.date || "";
  const lastDate = chartData[chartData.length - 1]?.date || "";
  const xTicks = firstDate === lastDate ? [firstDate] : [firstDate, lastDate];

  return (
    <div className="space-y-3">
      {/* Title + chart mode */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <h3 className="text-2xl font-medium tracking-tight">{metricLabel}</h3>
          <span className="rounded-full bg-gris px-2.5 py-0.5 text-[10px] font-medium text-gray-500">
            Componentes
          </span>
        </div>
        <div className="flex items-center gap-1 rounded-full border border-gray-200 p-0.5">
          <button
            type="button"
            onClick={() => setChartMode("area")}
            className={`px-2.5 py-1 text-[10px] font-medium rounded-full transition-colors cursor-pointer ${
              chartMode === "area" ? "bg-gray-900 text-white" : "text-gray-500 hover:text-gray-700"
            }`}
          >
            Línea
          </button>
          <button
            type="button"
            onClick={() => setChartMode("bar")}
            className={`px-2.5 py-1 text-[10px] font-medium rounded-full transition-colors cursor-pointer ${
              chartMode === "bar" ? "bg-gray-900 text-white" : "text-gray-500 hover:text-gray-700"
            }`}
          >
            Barras
          </button>
        </div>
      </div>

      {/* Period + filters — standard row */}
      <div className="flex items-center justify-between">
        <PeriodFilter period={period} onPeriodChange={setPeriod} />
        <FilterDropdown filters={filters} />
      </div>

      <FilterTags filters={tagFilters} />

      {/* Chart — full-width breakout */}
      {chartData.length === 0 ? (
        <div className="h-[280px] flex items-center justify-center bg-gris rounded-lg">
          <p className="text-gris-suave font-medium text-xs">Sin datos disponibles</p>
        </div>
      ) : (
        <div className="w-full overflow-hidden">
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              {chartMode === "area" ? (
                <AreaChart data={chartData} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
                  <defs>
                    <linearGradient id="universalGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={color} stopOpacity={0.3} />
                      <stop offset="95%" stopColor={color} stopOpacity={0} />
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
                  <Tooltip content={metric === "despachos" ? <DespachoTooltip /> : <ChartTooltip />} />
                  <Area
                    type="monotone"
                    dataKey="value"
                    name={metricLabel}
                    stroke={color}
                    strokeWidth={2}
                    fill="url(#universalGrad)"
                    dot={false}
                    activeDot={{ r: 4, fill: color }}
                  />
                </AreaChart>
              ) : (
                <BarChart data={chartData} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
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
                  <Tooltip content={metric === "despachos" ? <DespachoTooltip /> : <ChartTooltip />} />
                  <Bar
                    dataKey="value"
                    name={metricLabel}
                    fill={color}
                    radius={[4, 4, 0, 0]}
                    maxBarSize={32}
                  />
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Legend */}
      <div className="flex items-center gap-1.5 px-1">
        <span className="size-2 rounded-full" style={{ backgroundColor: color }} />
        <span className="text-xs font-medium text-gray-600">{metricLabel}</span>
      </div>
    </div>
  );
}
