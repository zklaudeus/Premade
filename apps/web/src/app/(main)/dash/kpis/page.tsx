"use client";

import { FilterDropdown, FilterTags } from "@/components/FilterDropdown";
import { KpiCard } from "@/components/KpiCard";
import { PageSkeleton } from "@/components/PageSkeleton";
import { PeriodFilter } from "@/components/PeriodFilter";
import { formatCLP, formatDateShort } from "@/lib/format";
import { printKpiReport } from "@/lib/print-kpis";
import { Button } from "@premade/ui/components/button";
import { Label } from "@premade/ui/components/label";
import { Switch } from "@premade/ui/components/switch";
import {
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
  Tooltip as UiTooltip,
} from "@premade/ui/components/tooltip";
import { IconPrinter } from "@tabler/icons-react";
import { useState } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import type { TooltipProps } from "recharts";
import { RankingCard } from "./_components/RankingCard";
import {
  toCrewItems,
  toProgressItems,
  toProjectItems,
  toStockItems,
  toTypologyItems,
  toWorkTypeItems,
  toWorkerItems,
  useKpisData,
} from "./_hooks/useKpisData";

// ─── Tab configs (stable refs) ──────────────────────────────

function ProdDispTooltip({ active, payload, label }: TooltipProps<number, string>) {
  if (!active || !payload || payload.length === 0) return null;
  const formattedLabel =
    typeof label === "string" && /^\d{4}-\d{2}-\d{2}$/.test(label)
      ? formatDateShort(label)
      : label;
  const row = payload[0]?.payload as
    | { production: number; dispatch: number; dispComponents: number; dispMaterials: number }
    | undefined;
  return (
    <div className="bg-white border border-gray-100 rounded-lg shadow-lg px-3 py-2">
      <p className="text-xs font-medium text-gray-700 mb-1">{formattedLabel}</p>
      {/* Producción */}
      <div className="flex items-center gap-2 text-xs font-medium">
        <span className="w-1.5 h-1.5 rounded-full bg-purple-500" />
        <span className="text-gray-500">Producción</span>
        <span className="text-gray-900 ml-auto">{row?.production?.toLocaleString("es-CL")}</span>
      </div>
      {/* Despacho total */}
      <div className="flex items-center gap-2 text-xs font-medium">
        <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
        <span className="text-gray-500">Despacho</span>
        <span className="text-gray-900 ml-auto">{row?.dispatch?.toLocaleString("es-CL")}</span>
      </div>
      {/* Breakdown only when both exist */}
      {row && row.dispMaterials > 0 && (
        <div className="mt-1 pt-1 border-t border-gray-100 space-y-0.5">
          <div className="flex items-center gap-2 text-[11px] font-medium">
            <span className="w-1 h-1 rounded-full bg-blue-400 ml-0.5" />
            <span className="text-gray-400">Componentes</span>
            <span className="text-gray-600 ml-auto">
              {row.dispComponents.toLocaleString("es-CL")}
            </span>
          </div>
          <div className="flex items-center gap-2 text-[11px] font-medium">
            <span className="w-1 h-1 rounded-full bg-blue-300 ml-0.5" />
            <span className="text-gray-400">Materiales</span>
            <span className="text-gray-600 ml-auto">
              {row.dispMaterials.toLocaleString("es-CL")}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

const PROJECT_TABS = [
  { key: "avance", label: "Avance" },
  { key: "desp", label: "Despachado" },
  { key: "facturado", label: "Facturado" },
];
const TYPOLOGY_TABS = [
  { key: "avance", label: "Avance" },
  { key: "cantidad", label: "Cantidad" },
  { key: "stock", label: "Stock" },
  { key: "valor", label: "Valor" },
];
const STOCK_TABS = [
  { key: "producido", label: "Producido" },
  { key: "despachado", label: "Despachado" },
  { key: "stock", label: "Stock" },
  { key: "requerido", label: "Requerido" },
  { key: "saldo", label: "Saldo" },
];
const CREW_TABS = [
  { key: "qty", label: "Componentes" },
  { key: "m2", label: "m²" },
  { key: "tipo", label: "Tipo trabajo" },
];
const WORK_TYPE_TABS = [
  { key: "tipos", label: "Tipos" },
  { key: "m2", label: "m²" },
];
const PROGRESS_TABS = [
  { key: "tipologia", label: "Tipología" },
  { key: "proyecto", label: "Proyecto" },
];

export default function KPIsPage() {
  const {
    dataLoading,
    period,
    setPeriod,
    showComparison,
    setShowComparison,
    filterDefs,
    avanceGlobal,
    stock,
    dispatchRatio,
    dispatchRatioGlobal,
    velocity,
    saldoPorProducirGlobal,
    etaDays,
    totalInvoicedValue,
    totalUninvoicedValue,
    stockValue,
    totalProdValue,
    totalDispValue,
    changeDispRatio,
    changeVelocity,
    changeInvoiced,
    totalProd,
    totalDisp,
    cumulativeData,
    projectRanking,
    typologyRanking,
    financialRanking,
    stockData,
    crewRanking,
    workTypeRanking,
    progressByTypology,
    progressByProject,
    workerRanking,
    perProjectStats,
  } = useKpisData();

  // ── Tab states for ranking cards ──────────────────────────
  const [projectTab, setProjectTab] = useState("avance");
  const [typologyTab, setTypologyTab] = useState("avance");
  const [stockTab, setStockTab] = useState("producido");
  const [crewTab, setCrewTab] = useState("qty");
  const [workTypeTab, setWorkTypeTab] = useState("tipos");
  const [progressTab, setProgressTab] = useState("tipologia");

  if (dataLoading) return <PageSkeleton showTitle kpiCount={8} tableRows={5} />;

  // ── Ranking card items ────────────────────────────────────
  const projectItems = toProjectItems(projectRanking, projectTab);
  const typologyItems = toTypologyItems(typologyRanking, typologyTab);
  const stockItems = toStockItems(stockData, stockTab);
  const crewItems = toCrewItems(crewRanking, crewTab);
  const workTypeItems = toWorkTypeItems(workTypeRanking, workTypeTab);
  const progressItems =
    progressTab === "proyecto"
      ? toProgressItems(progressByProject)
      : toProgressItems(progressByTypology);
  const workerItems = toWorkerItems(workerRanking);

  // ── Chart ticks ───────────────────────────────────────────
  const firstDate = cumulativeData[0]?.date || "";
  const lastDate = cumulativeData[cumulativeData.length - 1]?.date || "";
  const xTicks = firstDate === lastDate ? [firstDate] : [firstDate, lastDate];

  // ── ETA display ───────────────────────────────────────────
  const etaDisplay = etaDays === null ? "—" : etaDays === 0 ? "Listo" : `${etaDays} días`;

  return (
    <TooltipProvider delayDuration={200}>
      <div className="space-y-8 overflow-x-hidden">
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-bold tracking-tight">KPIs</h1>
          <UiTooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="size-9 cursor-pointer"
                onClick={() => {
                  const activeFilters: string[] = [];
                  let projectLabel = "Todos los proyectos";
                  for (const f of filterDefs) {
                    if (f.value !== "all") {
                      const opt = f.options.find((o) => o.id === f.value);
                      if (opt) {
                        activeFilters.push(`${f.placeholder}: ${opt.label}`);
                        if (f.key === "project") projectLabel = opt.label;
                      }
                    }
                  }
                  printKpiReport({
                    period,
                    activeFilters,
                    projectLabel,
                    avanceGlobal,
                    stock,
                    dispatchRatio,
                    dispatchRatioGlobal,
                    velocity,
                    saldoPorProducirGlobal,
                    etaDays,
                    totalInvoicedValue,
                    totalUninvoicedValue,
                    stockValue,
                    totalProd,
                    totalDisp,
                    totalProdValue,
                    totalDispValue,
                    projectRanking,
                    typologyRanking,
                    crewRanking,
                    financialRanking,
                    workTypeRanking,
                    workerRanking,
                    perProjectStats,
                  });
                }}
              >
                <IconPrinter className="size-5 text-gray-500" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              <p>Imprimir informe KPI</p>
            </TooltipContent>
          </UiTooltip>
        </div>

        {/* Filters */}
        <div className="flex items-center justify-between mx-2">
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

        <FilterTags filters={filterDefs} />

        {/* KPI Grid — 8 cards, gerente-focused */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-1">
          <KpiCard
            label="Avance global"
            value={`${avanceGlobal}%`}
            tooltip="Porcentaje total de componentes producidos vs requeridos"
          />
          <KpiCard
            label="Stock acumulado"
            value={stock}
            tooltip="Inventario actual: producido − despachado (acumulado total)"
          />
          <KpiCard
            label="Ratio despacho"
            value={`${dispatchRatio}%`}
            tooltip="% de componentes producidos que se han despachado"
            change={changeDispRatio}
            showChange={showComparison}
          />
          <KpiCard
            label="Ratio despacho global"
            value={`${dispatchRatioGlobal}%`}
            tooltip="% del total requerido del proyecto que se ha despachado (incluye materiales)"
          />
          <KpiCard
            label="Velocidad"
            value={`${velocity}/día`}
            tooltip="Promedio de componentes producidos por día en el período"
            change={changeVelocity}
            showChange={showComparison}
          />
          <KpiCard
            label="Valor producido"
            value={formatCLP(totalProdValue)}
            tooltip="Valor de componentes producidos en el período (excluye materiales)"
          />
          <KpiCard
            label="Valor despachado"
            value={formatCLP(totalDispValue)}
            tooltip="Valor total despachado en el período (incluye materiales)"
          />
          <KpiCard
            label="Facturado"
            value={formatCLP(totalInvoicedValue)}
            tooltip="Valor total de despachos facturados"
            change={changeInvoiced}
            showChange={showComparison}
          />
          <KpiCard
            label="Sin facturar"
            value={formatCLP(totalUninvoicedValue)}
            tooltip="Valor despachado sin factura — dinero por cobrar"
          />
          <KpiCard
            label="Valor en stock"
            value={formatCLP(stockValue)}
            tooltip="Valor de componentes en bodega sin despachar"
          />
          <KpiCard
            label="Saldo por producir"
            value={formatCLP(saldoPorProducirGlobal)}
            tooltip="Valor de componentes que faltan por fabricar para completar el proyecto"
          />
          <KpiCard
            label="ETA proyecto"
            value={etaDisplay}
            tooltip="Días estimados para terminar al ritmo actual"
          />
        </div>

        {/* Cumulative chart — 2 lines: producción + despacho */}
        {cumulativeData.length > 0 && (
          <div className="space-y-3">
            <h2 className="text-xl font-medium">Producción vs Despacho</h2>
            <div className="w-full overflow-hidden">
              <div className="h-[280px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={cumulativeData}
                    margin={{ top: 10, right: 10, left: 10, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="kpiProdGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#a855f7" stopOpacity={0.25} />
                        <stop offset="95%" stopColor="#a855f7" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="kpiDispGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.15} />
                        <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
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
                    <Tooltip content={<ProdDispTooltip />} />
                    <Area
                      type="monotone"
                      dataKey="production"
                      name="Producción"
                      stroke="#a855f7"
                      strokeWidth={2}
                      fill="url(#kpiProdGrad)"
                      dot={false}
                      activeDot={{ r: 4, fill: "#a855f7" }}
                    />
                    <Area
                      type="monotone"
                      dataKey="dispatch"
                      name="Despacho"
                      stroke="#3b82f6"
                      strokeWidth={2}
                      fill="url(#kpiDispGrad)"
                      dot={false}
                      activeDot={{ r: 4, fill: "#3b82f6" }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
            {/* Legend */}
            <div className="flex items-center gap-4 px-1">
              <div className="flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-purple-500" />
                <span className="text-xs font-medium text-gray-600">Producción</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-blue-500" />
                <span className="text-xs font-medium text-gray-600">Despacho</span>
              </div>
            </div>
          </div>
        )}

        {/* Analytics ranking cards — 3×2 grid */}
        <div className="grid md:grid-cols-2 gap-4">
          <RankingCard
            title="Proyectos"
            tabs={PROJECT_TABS}
          activeTab={projectTab}
            onTabChange={setProjectTab}
            items={projectItems}
            maxValue={projectTab === "avance" ? 100 : undefined}
            emptyMessage="Sin proyectos registrados"
          />
          <RankingCard
            title="Tipologías"
            tabs={TYPOLOGY_TABS}
            activeTab={typologyTab}
            onTabChange={setTypologyTab}
            items={typologyItems}
            maxValue={typologyTab === "avance" ? 100 : undefined}
            emptyMessage="Sin tipologías registradas"
          />
          </div>
                  <div className="grid">

          <RankingCard
            title="Componentes"
            tabs={STOCK_TABS}
            activeTab={stockTab}
            onTabChange={setStockTab}
            items={stockItems}
            emptyMessage="Sin componentes registrados"
          />
          </div>

          <div className="grid md:grid-cols-2 gap-4">
          <RankingCard
            title="Cuadrillas"
            tabs={CREW_TABS}
            activeTab={crewTab}
            onTabChange={setCrewTab}
            items={crewItems}
            emptyMessage="Sin cuadrillas con producción"
          />
          <RankingCard
            title="Trabajos"
            tabs={WORK_TYPE_TABS}
            activeTab={workTypeTab}
            onTabChange={setWorkTypeTab}
            items={workTypeItems}
            emptyMessage="Sin trabajos registrados"
          />
          <RankingCard
            title="Avance"
            tabs={PROGRESS_TABS}
            activeTab={progressTab}
            onTabChange={setProgressTab}
            items={progressItems}
            maxValue={100}
            emptyMessage="Sin datos de avance"
          />
          <RankingCard
            title="Trabajadores"
            items={workerItems}
            emptyMessage="Sin trabajadores con producción"
          />
        </div>
      </div>
    </TooltipProvider>
  );
}
