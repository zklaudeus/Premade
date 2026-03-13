"use client";

import { Calendar, type DayActivity } from "@/components/Calendar";
import { DayDetailDialog } from "@/components/DayDetailDialog";
import { EntryWizardDialog } from "@/components/EntryWizardDialog";
import { type AnalyticsPeriod, PeriodFilter, filterByPeriod } from "@/components/PeriodFilter";
import { PAGE_SIZE, TablePagination } from "@/components/TablePagination";
import { exportToCsv } from "@/lib/csv-export";
import { callFunction } from "@/lib/firebase/functions";
import { formatCLP, formatDateCL } from "@/lib/format";
import { useCrewStore } from "@/stores/crew-store";
import { useDispatchStore } from "@/stores/dispatch-store";
import { useMockData } from "@/stores/mock-store";
import { useProductionStore } from "@/stores/production-store";
import { useProjectStore } from "@/stores/project-store";
import { useWorkTypeStore } from "@/stores/work-type-store";
import type { Crew, Product, Variable, WorkType } from "@premade/types";
import { Button } from "@premade/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@premade/ui/components/dropdown-menu";
import { Input } from "@premade/ui/components/input";
import { Separator } from "@premade/ui/components/separator";
import { Skeleton } from "@premade/ui/components/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@premade/ui/components/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@premade/ui/components/tabs";
import {
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
  Tooltip as UiTooltip,
} from "@premade/ui/components/tooltip";
import { IconChartArea, IconDots, IconDownload, IconPlus, IconTable } from "@tabler/icons-react";
import { format } from "date-fns";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  CrewProductionChart,
  DispatchByProjectChart,
  ProductionDispatchChart,
} from "./_components/ActivityCharts";
import {
  AnalyticsDrawer,
  type AnalyticsView,
  type VariableWithContext,
} from "./_components/AnalyticsDrawer";
import { CreateProjectDialog } from "./_components/CreateProjectDialog";
import { CrewAnalytics } from "./_components/CrewAnalytics";
import { CuadrillaDialog } from "./_components/CuadrillaDialog";
import { DeleteCuadrillaDialog } from "./_components/DeleteCuadrillaDialog";
import { DeleteWorkTypeDialog } from "./_components/DeleteWorkTypeDialog";
import { WorkTypeDialog } from "./_components/WorkTypeDialog";

// ─── KPI Card ───────────────────────────────────────────────

function KpiCard({
  label,
  value,
  subtitle,
  onClick,
}: {
  label: string;
  value: number | string;
  subtitle?: string;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-xl border border-gray-200 p-4 text-left transition-colors ${onClick ? "hover:bg-gray-50 cursor-pointer" : ""}`}
    >
      <p className="text-sm text-gray-500 font-medium">{label}</p>
      <p className="text-2xl font-medium mt-1">{value}</p>
      {subtitle && <p className="text-xs text-gray-400 font-medium mt-0.5">{subtitle}</p>}
    </button>
  );
}

// ─── Main Page ──────────────────────────────────────────────

export default function DashPage() {
  const { projects, loading: projectsLoading, fetchProjects } = useProjectStore();
  const { crews, loading: crewsLoading, fetchCrews } = useCrewStore();
  const {
    workTypes,
    loading: workTypesLoading,
    fetchWorkTypes,
    updateWorkType,
  } = useWorkTypeStore();
  const { entries: prodEntries, fetchEntries: fetchProdEntries } = useProductionStore();
  const { entries: dispEntries, fetchEntries: fetchDispEntries } = useDispatchStore();

  // All products & variables (with context) across all projects
  const [allProducts, setAllProducts] = useState<Map<string, Product[]>>(new Map());
  const [allVariables, setAllVariables] = useState<VariableWithContext[]>([]);
  const [dataLoading, setDataLoading] = useState(false);

  // Analytics drawer
  const [analyticsOpen, setAnalyticsOpen] = useState(false);
  const [analyticsView, setAnalyticsView] = useState<AnalyticsView>("production");

  // Wizard dialog
  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizardDate, setWizardDate] = useState<Date>(new Date());
  const [dayDetailOpen, setDayDetailOpen] = useState(false);

  // Create project
  const [createProjectOpen, setCreateProjectOpen] = useState(false);

  // Cuadrilla dialogs
  const [cuadrillaDialogOpen, setCuadrillaDialogOpen] = useState(false);
  const [editingCrew, setEditingCrew] = useState<Crew | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingCrew, setDeletingCrew] = useState<Crew | null>(null);

  // WorkType dialogs
  const [workTypeDialogOpen, setWorkTypeDialogOpen] = useState(false);
  const [editingWorkType, setEditingWorkType] = useState<WorkType | null>(null);
  const [deleteWtDialogOpen, setDeleteWtDialogOpen] = useState(false);
  const [deletingWorkType, setDeletingWorkType] = useState<WorkType | null>(null);

  // Inline rate editing
  const [editingRateId, setEditingRateId] = useState<string | null>(null);
  const [editingRateValue, setEditingRateValue] = useState("");
  const [savingRate, setSavingRate] = useState(false);

  // Table vs Chart toggle — charts first by default
  const [viewMode, setViewMode] = useState<"table" | "chart">("chart");

  // Period filter — separate per tab + KPIs
  const [periodGeneral, setPeriodGeneral] = useState<AnalyticsPeriod>("30d");
  const [periodProd, setPeriodProd] = useState<AnalyticsPeriod>("30d");
  const [periodDisp, setPeriodDisp] = useState<AnalyticsPeriod>("30d");
  const [periodKpi, setPeriodKpi] = useState<AnalyticsPeriod>("30d");

  // Pagination state per table (reset when period changes)
  const [generalPage, setGeneralPage] = useState(0);
  const [prodPage, setProdPage] = useState(0);
  const [dispPage, setDispPage] = useState(0);

  // Day detail from table row click
  const [_tableDetailDate, _setTableDetailDate] = useState<Date | null>(null);

  // Mock data switch (shared across all pages via Zustand store)
  const { useMock, mockData, hasMock, toggleMock, isDev } = useMockData();

  useEffect(() => {
    fetchProjects();
    fetchCrews();
    fetchWorkTypes();
    fetchProdEntries();
    fetchDispEntries();
  }, [fetchProjects, fetchCrews, fetchWorkTypes, fetchProdEntries, fetchDispEntries]);

  // Load all products + variables for all projects (for KPI calculations)
  const loadAllData = useCallback(async () => {
    if (projects.length === 0) return;
    setDataLoading(true);
    try {
      const prodMap = new Map<string, Product[]>();
      const vars: VariableWithContext[] = [];

      // Fetch all products in parallel
      const productResults = await Promise.all(
        projects.map((project) =>
          callFunction<Product[]>("getProductsByProjectFn", {
            projectId: project.id,
          }).then((resp) => ({ projectId: project.id, products: resp.data ?? [] }))
        )
      );

      for (const { projectId, products } of productResults) {
        prodMap.set(projectId, products);
      }

      // Fetch all variables in parallel
      const varRequests: Array<{
        projectId: string;
        productId: string;
      }> = [];
      for (const { projectId, products } of productResults) {
        for (const product of products) {
          varRequests.push({ projectId, productId: product.id });
        }
      }

      const varResults = await Promise.all(
        varRequests.map((req) =>
          callFunction<Variable[]>("getVariablesByProductFn", req).then((resp) => ({
            ...req,
            variables: resp.data ?? [],
          }))
        )
      );

      for (const { projectId, productId, variables } of varResults) {
        for (const v of variables) {
          vars.push({ ...v, projectId, productId });
        }
      }

      setAllProducts(prodMap);
      setAllVariables(vars);
    } catch (err) {
      console.error("Error loading products/variables:", err);
    } finally {
      setDataLoading(false);
    }
  }, [projects]);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  // Re-fetch products/variables when the user navigates back (window focus)
  useEffect(() => {
    const onFocus = () => {
      loadAllData();
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [loadAllData]);

  // ─── Effective data (merge mock when switch is on) ──────────
  const effectiveProjects = hasMock && mockData ? [...projects, ...mockData.projects] : projects;
  const effectiveCrews = hasMock && mockData ? [...crews, ...mockData.crews] : crews;
  const effectiveWorkTypes =
    hasMock && mockData ? [...workTypes, ...mockData.workTypes] : workTypes;
  const effectiveProd =
    hasMock && mockData ? [...prodEntries, ...mockData.prodEntries] : prodEntries;
  const effectiveDisp =
    hasMock && mockData ? [...dispEntries, ...mockData.dispEntries] : dispEntries;
  const effectiveProducts = useMemo(() => {
    if (!hasMock || !mockData) return allProducts;
    const merged = new Map(allProducts);
    for (const [k, v] of mockData.productsByProject) {
      merged.set(k, [...(merged.get(k) ?? []), ...v]);
    }
    return merged;
  }, [allProducts, hasMock, mockData]);
  const effectiveVariables = useMemo(
    () => (hasMock && mockData ? [...allVariables, ...mockData.allVariables] : allVariables),
    [allVariables, hasMock, mockData]
  );

  // Calendar activity dates
  const activityDates = useMemo(() => {
    const dates = new Set<string>();
    for (const e of effectiveProd) dates.add(e.date);
    for (const e of effectiveDisp) dates.add(e.date);
    return dates;
  }, [effectiveProd, effectiveDisp]);

  // Day activity map — production/dispatch counts per day
  const dayActivityMap = useMemo(() => {
    const map = new Map<string, DayActivity>();
    for (const e of effectiveProd) {
      const cur = map.get(e.date) ?? { production: 0, dispatch: 0 };
      cur.production += e.quantity;
      map.set(e.date, cur);
    }
    for (const e of effectiveDisp) {
      const cur = map.get(e.date) ?? { production: 0, dispatch: 0 };
      cur.dispatch += e.quantity;
      map.set(e.date, cur);
    }
    return map;
  }, [effectiveProd, effectiveDisp]);

  // Lookups for display names
  const crewMap = useMemo(
    () => new Map(effectiveCrews.map((c) => [c.id, c.name])),
    [effectiveCrews]
  );
  const projectMap = useMemo(
    () => new Map(effectiveProjects.map((p) => [p.id, p.name])),
    [effectiveProjects]
  );
  const workTypeMap = useMemo(
    () => new Map(effectiveWorkTypes.map((w) => [w.id, w.name])),
    [effectiveWorkTypes]
  );
  const workTypeRateMap = useMemo(
    () => new Map(effectiveWorkTypes.map((w) => [w.id, w.ratePerM2 ?? 0])),
    [effectiveWorkTypes]
  );
  const productMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const [, products] of effectiveProducts) {
      for (const p of products) map.set(p.id, p.name);
    }
    return map;
  }, [effectiveProducts]);
  const variableMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const v of effectiveVariables) map.set(v.id, v.name);
    return map;
  }, [effectiveVariables]);

  // ─── Filtered data by period (per tab) ───────────────────────
  const filteredProdGeneral = useMemo(
    () => filterByPeriod(effectiveProd, periodGeneral),
    [effectiveProd, periodGeneral]
  );
  const filteredDispGeneral = useMemo(
    () => filterByPeriod(effectiveDisp, periodGeneral),
    [effectiveDisp, periodGeneral]
  );
  const filteredProd = useMemo(
    () => filterByPeriod(effectiveProd, periodProd),
    [effectiveProd, periodProd]
  );
  const filteredDisp = useMemo(
    () => filterByPeriod(effectiveDisp, periodDisp),
    [effectiveDisp, periodDisp]
  );
  const filteredProdKpi = useMemo(
    () => filterByPeriod(effectiveProd, periodKpi),
    [effectiveProd, periodKpi]
  );
  const filteredDispKpi = useMemo(
    () => filterByPeriod(effectiveDisp, periodKpi),
    [effectiveDisp, periodKpi]
  );

  // ─── KPI Computations ──────────────────────────────────────
  const flatProducts = useMemo(
    () => Array.from(effectiveProducts.values()).flat(),
    [effectiveProducts]
  );
  const activeProjects = effectiveProjects.filter((p) => p.status === "active");
  const totalProd = filteredProdKpi.reduce((sum, e) => sum + e.quantity, 0);
  const totalDisp = filteredDispKpi.reduce((sum, e) => sum + e.quantity, 0);
  const totalObjective = flatProducts.reduce((s, p) => s + p.quantity, 0);

  // Total m² produced/dispatched
  const varM2Map = useMemo(() => {
    const m = new Map<string, number>();
    for (const v of effectiveVariables) m.set(v.id, v.m2 ?? 0);
    return m;
  }, [effectiveVariables]);
  const totalM2Prod = filteredProdKpi.reduce(
    (s, e) => s + e.quantity * (varM2Map.get(e.variableId) ?? 0),
    0
  );
  const totalM2Disp = filteredDispKpi.reduce(
    (s, e) => s + e.quantity * (varM2Map.get(e.variableId) ?? 0),
    0
  );

  // Fabrication cost = costPerM2 * Σ(m2 * requiredPerUnit) per product unit × product.quantity
  const totalFabCost = useMemo(() => {
    let total = 0;
    for (const [projectId, products] of effectiveProducts) {
      for (const product of products) {
        const pVars = effectiveVariables.filter(
          (v) => v.productId === product.id && v.projectId === projectId
        );
        const m2PerUnit = pVars.reduce((s, v) => s + (v.m2 ?? 0) * v.requiredPerUnit, 0);
        total += (product.costPerM2 ?? 0) * m2PerUnit * product.quantity;
      }
    }
    return total;
  }, [effectiveProducts, effectiveVariables]);

  // Billing/invoicing: dispatches marked as invoiced
  const invoicedDisp = filteredDispKpi.filter((e) => e.invoiced);
  const totalInvoicedQty = invoicedDisp.reduce((s, e) => s + e.quantity, 0);
  // Invoiced value: use variable price or product price or 0
  const varPriceMap = useMemo(() => {
    const m = new Map<string, number>();
    const productPriceMap = new Map<string, number>();
    for (const [, products] of effectiveProducts) {
      for (const p of products) if (p.price) productPriceMap.set(p.id, p.price);
    }
    for (const v of effectiveVariables) {
      m.set(v.id, v.price ?? productPriceMap.get(v.productId) ?? 0);
    }
    return m;
  }, [effectiveVariables, effectiveProducts]);

  const totalInvoicedValue = invoicedDisp.reduce(
    (s, e) => s + e.quantity * (varPriceMap.get(e.variableId) ?? 0),
    0
  );
  const totalDispValue = filteredDispKpi.reduce(
    (s, e) => s + e.quantity * (varPriceMap.get(e.variableId) ?? 0),
    0
  );

  // Stats: count by work type (derived from variable's workTypeIds)
  const varWorkTypeMapEffective = useMemo(
    () => new Map(effectiveVariables.map((v) => [v.id, v.workTypeIds ?? []])),
    [effectiveVariables]
  );
  const prodByWorkType = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of filteredProdKpi) {
      const workTypeIds = varWorkTypeMapEffective.get(e.variableId) ?? [];
      if (workTypeIds.length === 0) {
        const key = e.workTypeId || "sin-tipo";
        map.set(key, (map.get(key) ?? 0) + e.quantity);
      } else {
        for (const wtId of workTypeIds) {
          map.set(wtId, (map.get(wtId) ?? 0) + e.quantity);
        }
      }
    }
    return map;
  }, [filteredProdKpi, varWorkTypeMapEffective]);

  // ─── Casas fabricadas por proyecto / tipología ───────────────
  // For each product: casas = min across variables of floor(produced / requiredPerUnit)
  const casasFabricadas = useMemo(() => {
    // Build production totals per variableId
    const prodByVar = new Map<string, number>();
    for (const e of filteredProdKpi) {
      prodByVar.set(e.variableId, (prodByVar.get(e.variableId) ?? 0) + e.quantity);
    }

    const rows: Array<{
      projectId: string;
      projectName: string;
      productId: string;
      productName: string;
      objective: number;
      casasFabricadas: number;
      porcentaje: number;
    }> = [];

    for (const [projectId, products] of effectiveProducts) {
      const projName = projectMap.get(projectId) ?? projectId;
      for (const product of products) {
        const pVars = effectiveVariables.filter(
          (v) => v.projectId === projectId && v.productId === product.id
        );
        if (pVars.length === 0) continue;

        // Min across all variables of floor(produced / requiredPerUnit)
        let minCasas = Number.POSITIVE_INFINITY;
        for (const v of pVars) {
          const produced = prodByVar.get(v.id) ?? 0;
          const casas = v.requiredPerUnit > 0 ? Math.floor(produced / v.requiredPerUnit) : 0;
          minCasas = Math.min(minCasas, casas);
        }
        if (minCasas === Number.POSITIVE_INFINITY) minCasas = 0;

        const pct = product.quantity > 0 ? Math.round((minCasas / product.quantity) * 100) : 0;

        rows.push({
          projectId,
          projectName: projName,
          productId: product.id,
          productName: product.name,
          objective: product.quantity,
          casasFabricadas: minCasas,
          porcentaje: pct,
        });
      }
    }
    return rows;
  }, [filteredProdKpi, effectiveProducts, effectiveVariables, projectMap]);

  // Aggregate casas by project for the chart
  const casasByProject = useMemo(() => {
    const map = new Map<string, { name: string; fabricadas: number; objetivo: number }>();
    for (const row of casasFabricadas) {
      const prev = map.get(row.projectId) ?? { name: row.projectName, fabricadas: 0, objetivo: 0 };
      prev.fabricadas += row.casasFabricadas;
      prev.objetivo += row.objective;
      map.set(row.projectId, prev);
    }
    return Array.from(map.values());
  }, [casasFabricadas]);

  const totalCasasFabricadas = casasFabricadas.reduce((s, r) => s + r.casasFabricadas, 0);
  const totalCasasObjetivo = casasFabricadas.reduce((s, r) => s + r.objective, 0);

  function openAnalytics(view: AnalyticsView) {
    setAnalyticsView(view);
    setAnalyticsOpen(true);
  }

  function handleDayClick(date: Date) {
    setWizardDate(date);
    const dateStr = format(date, "yyyy-MM-dd");
    const hasEntries = activityDates.has(dateStr);
    if (hasEntries) {
      setDayDetailOpen(true);
    } else {
      setWizardOpen(true);
    }
  }

  function handleAddFromDay() {
    setDayDetailOpen(false);
    setWizardOpen(true);
  }

  function handleWizardSuccess() {
    fetchProdEntries();
    fetchDispEntries();
  }

  function handleEntriesChanged() {
    fetchProdEntries();
    fetchDispEntries();
  }

  // ─── CSV Export ────────────────────────────────────────────
  const exportProdCsv = useCallback(() => {
    exportToCsv(
      "produccion",
      ["Fecha", "Proyecto", "Tipología", "Componente", "Cuadrilla", "Cantidad"],
      filteredProd.map((e) => [
        e.date,
        projectMap.get(e.projectId) ?? "",
        productMap.get(e.productId) ?? "",
        variableMap.get(e.variableId) ?? "",
        crewMap.get(e.crewId) ?? "",
        String(e.quantity),
      ])
    );
  }, [filteredProd, projectMap, productMap, variableMap, crewMap]);

  const exportDispCsv = useCallback(() => {
    exportToCsv(
      "despachos",
      [
        "Fecha",
        "Proyecto",
        "Tipología",
        "Componente",
        "Cantidad",
        "N° Guía",
        "Facturado",
        "Destino",
      ],
      filteredDisp.map((e) => [
        e.date,
        projectMap.get(e.projectId) ?? "",
        productMap.get(e.productId) ?? "",
        variableMap.get(e.variableId) ?? "",
        String(e.quantity),
        e.guideNumber ?? "",
        e.invoiced ? "Sí" : "No",
        e.destination ?? "",
      ])
    );
  }, [filteredDisp, projectMap, productMap, variableMap]);

  // Open day detail from table row
  function handleTableRowClick(dateStr: string) {
    const d = new Date(`${dateStr}T12:00:00`);
    setWizardDate(d);
    setDayDetailOpen(true);
  }

  return (
    <div className="space-y-8">
      {/* ─── Header: Crear proyecto + Mock switch + Period filter ─── */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => setCreateProjectOpen(true)}
          className="flex items-center gap-3 cursor-pointer group"
        >
          <h2 className="text-4xl font-bold tracking-tight group-hover:underline ">
            Crear nuevo proyecto
          </h2>
          <div className="bg-gris p-2 hover:text-black flex items-center justify-center rounded-full">
            <IconPlus className="size-5 text-gray-600" />
          </div>
        </button>

        <div className="flex items-center gap-3">
          {isDev && (
            <button
              type="button"
              onClick={toggleMock}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                useMock
                  ? "bg-violet-100 text-violet-700 border border-violet-300"
                  : "bg-gris text-gray-500 border border-gray-200"
              }`}
            >
              <span
                className={`size-2 rounded-full ${useMock ? "bg-violet-500" : "bg-gray-300"}`}
              />
              Mock data
            </button>
          )}
        </div>
      </div>

      {/* ─── Project list ─── */}
      <div>
        {projectsLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-5 w-36" />
            <Skeleton className="h-5 w-44" />
          </div>
        ) : effectiveProjects.length === 0 ? (
          <p className="text-sm text-gray-400">No hay proyectos aún</p>
        ) : (
          <div className="space-y-1 ml-10">
            {effectiveProjects.map((project, index) => (
              <Link
                key={project.id}
                href={`/dash/proyectos/${project.id}`}
                className="flex items-center gap-3 text-xl font-bold text-black hover:underline transition-colors py-0.5 cursor-pointer"
              >
                <div className="size-8 shrink-0 bg-gris text-gray-500 hover:text-black font-medium flex items-center justify-center rounded-full text-sm">
                  {index + 1}
                </div>
                {project.name}
              </Link>
            ))}
          </div>
        )}
      </div>

      <Separator className="bg-gray-200" />

      {(() => {
        const todayStr = format(new Date(), "yyyy-MM-dd");
        const todayActivity = dayActivityMap.get(todayStr);
        const todayProd = todayActivity?.production ?? 0;
        const todayDisp = todayActivity?.dispatch ?? 0;
        return (
          <div className="flex items-center gap-6 py-2">
            <span className="text-sm font-medium text-gray-400">Hoy</span>
            <span className="text-sm font-medium">{todayProd} producidos</span>
            <span className="text-sm font-medium">{todayDisp} despachados</span>
            <span className="text-sm font-medium text-gray-500">
              Stock del día: {todayProd - todayDisp}
            </span>
          </div>
        );
      })()}

      <Calendar
        onDayClick={handleDayClick}
        activityDates={activityDates}
        dayActivityMap={dayActivityMap}
      />

      <Separator className="bg-gray-200" />

      <Tabs defaultValue="general">
        <div className="flex items-center justify-between">
          <TabsList className="bg-transparent border-b border-gray-200 rounded-none flex-1 justify-start gap-4 px-0 h-auto pb-0 flex-wrap">
            <TabsTrigger
              value="general"
              className="rounded-none border-b-2 border-transparent data-[state=active]:border-black data-[state=active]:shadow-none px-1 pb-2 text-sm font-medium cursor-pointer"
            >
              General
            </TabsTrigger>
            <TabsTrigger
              value="produccion"
              className="rounded-none border-b-2 border-transparent data-[state=active]:border-black data-[state=active]:shadow-none px-1 pb-2 text-sm font-medium cursor-pointer"
            >
              Producción
            </TabsTrigger>
            <TabsTrigger
              value="despachos"
              className="rounded-none border-b-2 border-transparent data-[state=active]:border-black data-[state=active]:shadow-none px-1 pb-2 text-sm font-medium cursor-pointer"
            >
              Despachos
            </TabsTrigger>
            <TabsTrigger
              value="cuadrillas"
              className="rounded-none border-b-2 border-transparent data-[state=active]:border-black data-[state=active]:shadow-none px-1 pb-2 text-sm font-medium cursor-pointer"
            >
              Cuadrillas
            </TabsTrigger>
            <TabsTrigger
              value="trabajos"
              className="rounded-none border-b-2 border-transparent data-[state=active]:border-black data-[state=active]:shadow-none px-1 pb-2 text-sm font-medium cursor-pointer"
            >
              Tipos de trabajo
            </TabsTrigger>
          </TabsList>
          {/* View toggle with tooltips */}
          <TooltipProvider delayDuration={200}>
            <div className="flex items-center gap-0.5 bg-gris rounded-lg p-0.5 mb-1 ml-3 shrink-0">
              <UiTooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={() => setViewMode("chart")}
                    aria-label="Ver gráfico"
                    className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                      viewMode === "chart" ? "bg-white shadow-sm" : "hover:bg-gray-200/50"
                    }`}
                  >
                    <IconChartArea className="size-4 text-gray-600" />
                  </button>
                </TooltipTrigger>
                <TooltipContent>Ver gráfico</TooltipContent>
              </UiTooltip>
              <UiTooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={() => setViewMode("table")}
                    aria-label="Ver tabla"
                    className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                      viewMode === "table" ? "bg-white shadow-sm" : "hover:bg-gray-200/50"
                    }`}
                  >
                    <IconTable className="size-4 text-gray-600" />
                  </button>
                </TooltipTrigger>
                <TooltipContent>Ver tabla</TooltipContent>
              </UiTooltip>
            </div>
          </TooltipProvider>
        </div>

        {/* ── General Tab ── */}

        <TabsContent value="general" className="pt-4 space-y-6">
          <PeriodFilter
            period={periodGeneral}
            onPeriodChange={(p) => {
              setPeriodGeneral(p);
              setGeneralPage(0);
            }}
          />
          {filteredProdGeneral.length === 0 && filteredDispGeneral.length === 0 ? (
            <p className="text-sm text-gray-400">No hay registros aún.</p>
          ) : (
            <>
              {/* Chart — only when viewMode is chart */}
              {viewMode === "chart" && (
                <div>
                  <p className="text-sm font-medium text-gray-500 mb-2">Producción vs Despacho</p>
                  <ProductionDispatchChart
                    prodEntries={filteredProdGeneral}
                    dispEntries={filteredDispGeneral}
                  />
                </div>
              )}
              {/* Table — only when viewMode is table */}
              {viewMode === "table" && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-sm font-medium text-gray-500">Registros</p>
                    <button
                      type="button"
                      onClick={() => {
                        const all = [
                          ...filteredProdGeneral.map((e) => ({
                            date: e.date,
                            tipo: "Producción",
                            proyecto: projectMap.get(e.projectId) ?? "",
                            tipologia: productMap.get(e.productId) ?? "",
                            componente: variableMap.get(e.variableId) ?? "",
                            cuadrilla: crewMap.get(e.crewId) ?? "",
                            cantidad: String(e.quantity),
                          })),
                          ...filteredDispGeneral.map((e) => ({
                            date: e.date,
                            tipo: "Despacho",
                            proyecto: projectMap.get(e.projectId) ?? "",
                            tipologia: productMap.get(e.productId) ?? "",
                            componente: variableMap.get(e.variableId) ?? "",
                            cuadrilla: "",
                            cantidad: String(e.quantity),
                          })),
                        ].sort((a, b) => b.date.localeCompare(a.date));
                        exportToCsv(
                          "general",
                          [
                            "Fecha",
                            "Tipo",
                            "Proyecto",
                            "Tipología",
                            "Componente",
                            "Cuadrilla",
                            "Cantidad",
                          ],
                          all.map((r) => [
                            r.date,
                            r.tipo,
                            r.proyecto,
                            r.tipologia,
                            r.componente,
                            r.cuadrilla,
                            r.cantidad,
                          ])
                        );
                      }}
                      className="flex items-center gap-1 text-xs font-medium text-gray-500 hover:text-gray-700 transition-colors cursor-pointer"
                    >
                      <IconDownload className="size-3.5" /> CSV
                    </button>
                  </div>
                  {(() => {
                    const allGeneralRows = [
                      ...filteredProdGeneral.map((e) => ({ ...e, _kind: "prod" as const })),
                      ...filteredDispGeneral.map((e) => ({ ...e, _kind: "disp" as const })),
                    ].sort((a, b) => b.date.localeCompare(a.date));
                    const totalGeneral = allGeneralRows.length;
                    const pagedGeneralRows = allGeneralRows.slice(
                      generalPage * PAGE_SIZE,
                      (generalPage + 1) * PAGE_SIZE
                    );
                    return (
                      <>
                        <Table>
                          <TableHeader>
                            <TableRow className="bg-gris rounded-xl">
                              <TableHead>Fecha</TableHead>
                              <TableHead>Tipo</TableHead>
                              <TableHead>Proyecto</TableHead>
                              <TableHead>Componente</TableHead>
                              <TableHead className="text-right">Cantidad</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {pagedGeneralRows.map((entry) => (
                              <TableRow
                                key={entry.id}
                                className="bg-white hover:bg-gray-100/50 cursor-pointer"
                                onClick={() => handleTableRowClick(entry.date)}
                              >
                                <TableCell className="font-medium">
                                  {formatDateCL(entry.date)}
                                </TableCell>
                                <TableCell className="font-medium text-gray-600">
                                  {entry._kind === "prod" ? (
                                    <span className="inline-flex items-center gap-1">
                                      <img src="/produccion.png" alt="" className="size-3.5" />{" "}
                                      Producción
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1">
                                      <img src="/despacho.png" alt="" className="size-3.5" />{" "}
                                      Despacho
                                    </span>
                                  )}
                                </TableCell>
                                <TableCell className="font-medium text-gray-600">
                                  {projectMap.get(entry.projectId) ?? "—"}
                                </TableCell>
                                <TableCell className="font-medium text-gray-600">
                                  {variableMap.get(entry.variableId) ?? "—"}
                                </TableCell>
                                <TableCell className="font-medium text-right">
                                  {entry.quantity}
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                        <TablePagination
                          total={totalGeneral}
                          page={generalPage}
                          onPageChange={setGeneralPage}
                        />
                      </>
                    );
                  })()}
                </div>
              )}

              {/* ─── Casas fabricadas por proyecto ─── */}
              {casasFabricadas.length > 0 && (
                <>
                  <Separator className="bg-gray-200" />
                  <div>
                    <div className="flex items-center justify-center mb-2">
                      <p className="text-lg font-medium text-black">
                        Produccion / Objetivo -
                        <span className="ml-2 text-gray-900">
                          {totalCasasFabricadas} / {totalCasasObjetivo}
                        </span>
                      </p>
                    </div>

                    {/* Bar chart */}
                    {casasByProject.length > 0 && (
                      <div className="mb-4 mx-auto max-w-2xl">
                        <ResponsiveContainer
                          width="100%"
                          height={Math.max(120, casasByProject.length * 44)}
                        >
                          <BarChart data={casasByProject} layout="vertical">
                            <CartesianGrid
                              strokeDasharray="3 3"
                              stroke="#e5e7eb"
                              horizontal={false}
                            />
                            <XAxis
                              type="number"
                              tick={{ fontSize: 10, fill: "#999" }}
                              tickLine={false}
                              axisLine={false}
                            />
                            <YAxis
                              type="category"
                              dataKey="name"
                              tick={{ fontSize: 11, fill: "#666" }}
                              tickLine={false}
                              axisLine={false}
                              width={140}
                            />
                            <Tooltip
                              content={({ active, payload, label }) => {
                                if (!active || !payload || payload.length === 0) return null;
                                return (
                                  <div className="bg-white border border-gray-100 rounded-lg shadow-lg px-3 py-2">
                                    <p className="text-xs font-medium text-gray-700 mb-1">
                                      {label}
                                    </p>
                                    {payload.map((entry) => (
                                      <div
                                        key={entry.name}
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
                            <Bar
                              dataKey="fabricadas"
                              fill="#333"
                              radius={[0, 4, 4, 0]}
                              name="Fabricadas"
                            />
                            <Bar
                              dataKey="objetivo"
                              fill="#e5e7eb"
                              radius={[0, 4, 4, 0]}
                              name="Objetivo"
                            />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    )}

                    {/* Table */}
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-gris rounded-xl">
                          <TableHead>Proyecto</TableHead>
                          <TableHead>Tipología</TableHead>
                          <TableHead className="text-right">Fabricadas</TableHead>
                          <TableHead className="text-right">Objetivo</TableHead>
                          <TableHead className="text-right">%</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {casasFabricadas.map((row) => (
                          <TableRow
                            key={`${row.projectId}-${row.productId}`}
                            className="bg-white hover:bg-gray-100/50"
                          >
                            <TableCell className="font-medium text-gray-600">
                              {row.projectName}
                            </TableCell>
                            <TableCell className="font-medium">{row.productName}</TableCell>
                            <TableCell className="font-medium text-right">
                              {row.casasFabricadas}
                            </TableCell>
                            <TableCell className="font-medium text-right text-gray-500">
                              {row.objective}
                            </TableCell>
                            <TableCell className="font-medium text-right">
                              <span
                                className={
                                  row.porcentaje >= 100
                                    ? "text-green-700"
                                    : row.porcentaje >= 50
                                      ? "text-amber-600"
                                      : "text-gray-600"
                                }
                              >
                                {row.porcentaje}%
                              </span>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </>
              )}
            </>
          )}
        </TabsContent>

        {/* ── Producción Tab ── */}
        <TabsContent value="produccion" className="pt-4 space-y-6">
          <PeriodFilter
            period={periodProd}
            onPeriodChange={(p) => {
              setPeriodProd(p);
              setProdPage(0);
            }}
          />
          {filteredProd.length === 0 ? (
            <p className="text-sm text-gray-400">
              No hay registros. Click en un día del calendario para registrar.
            </p>
          ) : (
            <>
              {/* Chart — only when viewMode is chart */}
              {viewMode === "chart" && (
                <div>
                  <p className="text-sm font-medium text-gray-500 mb-2">
                    Producción por cuadrilla
                  </p>
                  <CrewProductionChart prodEntries={filteredProd} crewMap={crewMap} />
                </div>
              )}
              {/* Table — only when viewMode is table */}
              {viewMode === "table" && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-sm font-medium text-gray-500">Tabla de producción</p>
                    <button
                      type="button"
                      onClick={exportProdCsv}
                      className="flex items-center gap-1 text-xs font-medium text-gray-500 hover:text-gray-700 transition-colors cursor-pointer"
                    >
                      <IconDownload className="size-3.5" /> CSV
                    </button>
                  </div>
                  {(() => {
                    const sortedProd = [...filteredProd].sort((a, b) =>
                      b.date.localeCompare(a.date)
                    );
                    const pagedProd = sortedProd.slice(
                      prodPage * PAGE_SIZE,
                      (prodPage + 1) * PAGE_SIZE
                    );
                    return (
                      <>
                        <Table>
                          <TableHeader>
                            <TableRow className="bg-gris rounded-xl">
                              <TableHead>Fecha</TableHead>
                              <TableHead>Proyecto</TableHead>
                              <TableHead>Tipología</TableHead>
                              <TableHead>Componente</TableHead>
                              <TableHead>Cuadrilla</TableHead>
                              <TableHead className="text-right">Cantidad</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {pagedProd.map((entry) => (
                              <TableRow
                                key={entry.id}
                                className="bg-white hover:bg-gray-100/50 cursor-pointer"
                                onClick={() => handleTableRowClick(entry.date)}
                              >
                                <TableCell className="font-medium">
                                  {formatDateCL(entry.date)}
                                </TableCell>
                                <TableCell className="font-medium text-gray-600">
                                  {projectMap.get(entry.projectId) ?? "—"}
                                </TableCell>
                                <TableCell className="font-medium text-gray-600">
                                  {productMap.get(entry.productId) ?? "—"}
                                </TableCell>
                                <TableCell className="font-medium text-gray-600">
                                  {variableMap.get(entry.variableId) ?? "—"}
                                </TableCell>
                                <TableCell className="font-medium text-gray-600">
                                  {crewMap.get(entry.crewId) ?? "—"}
                                </TableCell>
                                <TableCell className="font-medium text-right">
                                  {entry.quantity}
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                        <TablePagination
                          total={sortedProd.length}
                          page={prodPage}
                          onPageChange={setProdPage}
                        />
                      </>
                    );
                  })()}
                </div>
              )}
            </>
          )}
        </TabsContent>

        {/* ── Despachos Tab ── */}
        <TabsContent value="despachos" className="pt-4 space-y-6">
          <PeriodFilter
            period={periodDisp}
            onPeriodChange={(p) => {
              setPeriodDisp(p);
              setDispPage(0);
            }}
          />
          {filteredDisp.length === 0 ? (
            <p className="text-sm text-gray-400">
              No hay registros. Click en un día del calendario para registrar.
            </p>
          ) : (
            <>
              {/* Chart — only when viewMode is chart */}
              {viewMode === "chart" && (
                <div>
                  <p className="text-sm font-medium text-gray-500 mb-2">Despachos por proyecto</p>
                  <DispatchByProjectChart dispEntries={filteredDisp} projectMap={projectMap} />
                </div>
              )}
              {/* Table — only when viewMode is table */}
              {viewMode === "table" && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-sm font-medium text-gray-500">Tabla de despachos</p>
                    <button
                      type="button"
                      onClick={exportDispCsv}
                      className="flex items-center gap-1 text-xs font-medium text-gray-500 hover:text-gray-700 transition-colors cursor-pointer"
                    >
                      <IconDownload className="size-3.5" /> CSV
                    </button>
                  </div>
                  {(() => {
                    const sortedDisp = [...filteredDisp].sort((a, b) =>
                      b.date.localeCompare(a.date)
                    );
                    const pagedDisp = sortedDisp.slice(
                      dispPage * PAGE_SIZE,
                      (dispPage + 1) * PAGE_SIZE
                    );
                    return (
                      <>
                        <Table>
                          <TableHeader>
                            <TableRow className="bg-gris rounded-xl">
                              <TableHead>Fecha</TableHead>
                              <TableHead>Proyecto</TableHead>
                              <TableHead>Componente</TableHead>
                              <TableHead className="text-right">Cantidad</TableHead>
                              <TableHead>N° Guía</TableHead>
                              <TableHead>Facturado</TableHead>
                              <TableHead>Destino</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {pagedDisp.map((entry) => (
                              <TableRow
                                key={entry.id}
                                className="bg-white hover:bg-gray-100/50 cursor-pointer"
                                onClick={() => handleTableRowClick(entry.date)}
                              >
                                <TableCell className="font-medium">
                                  {formatDateCL(entry.date)}
                                </TableCell>
                                <TableCell className="font-medium text-gray-600">
                                  {projectMap.get(entry.projectId) ?? "—"}
                                </TableCell>
                                <TableCell className="font-medium text-gray-600">
                                  {variableMap.get(entry.variableId) ?? "—"}
                                </TableCell>
                                <TableCell className="font-medium text-right">
                                  {entry.quantity}
                                </TableCell>
                                <TableCell className="font-medium text-gray-600">
                                  {entry.guideNumber || "—"}
                                </TableCell>
                                <TableCell>
                                  <span
                                    className={`text-xs font-medium px-2 py-0.5 rounded-full ${entry.invoiced ? "bg-green-50 text-green-700" : "bg-gray-100 text-gray-500"}`}
                                  >
                                    {entry.invoiced ? "Sí" : "No"}
                                  </span>
                                </TableCell>
                                <TableCell className="font-medium text-gray-600">
                                  {entry.destination || "—"}
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                        <TablePagination
                          total={sortedDisp.length}
                          page={dispPage}
                          onPageChange={setDispPage}
                        />
                      </>
                    );
                  })()}
                </div>
              )}
            </>
          )}
        </TabsContent>

        {/* ── Cuadrillas Tab ── */}
        <TabsContent value="cuadrillas" className="pt-4">
          {crewsLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-5 w-36" />
            </div>
          ) : (
            <>
              <CrewAnalytics
                crews={effectiveCrews}
                prodEntries={filteredProd}
                allVariables={effectiveVariables}
                projectMap={projectMap}
                productMap={productMap}
                workTypeMap={workTypeMap}
                workTypeRateMap={workTypeRateMap}
                varWorkTypeMap={varWorkTypeMapEffective}
                onEditCrew={(crew) => {
                  setEditingCrew(crew as Crew);
                  setCuadrillaDialogOpen(true);
                }}
                onDeleteCrew={(crew) => {
                  setDeletingCrew(crew as Crew);
                  setDeleteDialogOpen(true);
                }}
              />
              <button
                type="button"
                onClick={() => {
                  setEditingCrew(null);
                  setCuadrillaDialogOpen(true);
                }}
                className="mt-3 text-sm font-medium text-blue-600 hover:text-blue-700 hover:underline cursor-pointer"
              >
                Crear cuadrilla +
              </button>
            </>
          )}
        </TabsContent>

        {/* ── Tipos de trabajo Tab ── */}
        <TabsContent value="trabajos" className="pt-4 space-y-6">
          {workTypesLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-5 w-36" />
            </div>
          ) : effectiveWorkTypes.length === 0 ? (
            <p className="text-sm text-gray-400 mb-3">No hay tipos de trabajo</p>
          ) : (
            <div className="space-y-2 mb-3 max-w-lg mx-auto">
              {effectiveWorkTypes.map((wt) => {
                const qty = prodByWorkType.get(wt.id) ?? 0;
                const isEditingRate = editingRateId === wt.id;

                async function handleSaveRate() {
                  const rate = Number(editingRateValue);
                  if (Number.isNaN(rate) || rate <= 0) {
                    setEditingRateId(null);
                    return;
                  }
                  setSavingRate(true);
                  await updateWorkType({ id: wt.id, name: wt.name, ratePerM2: rate });
                  setSavingRate(false);
                  setEditingRateId(null);
                }

                return (
                  <div
                    key={wt.id}
                    className="flex items-center justify-between group rounded-lg border border-gray-200 px-4 py-3"
                  >
                    <div className="flex items-center gap-4 flex-1 min-w-0">
                      <div className="flex flex-col gap-0.5 min-w-0">
                        <span className="text-sm font-medium text-gray-800">{wt.name}</span>
                        {qty > 0 && (
                          <span className="text-xs font-medium text-gray-400">
                            {qty} componentes producidos
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      {/* Inline-editable rate */}
                      {isEditingRate ? (
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-medium text-gray-500">$</span>
                          <Input
                            variant="gris"
                            type="number"
                            min={1}
                            step="any"
                            className="w-24 h-8 text-sm"
                            value={editingRateValue}
                            onChange={(e) => setEditingRateValue(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") handleSaveRate();
                              if (e.key === "Escape") setEditingRateId(null);
                            }}
                            onBlur={handleSaveRate}
                            disabled={savingRate}
                            autoFocus
                          />
                          <span className="text-xs font-medium text-gray-500">/m²</span>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingRateId(wt.id);
                            setEditingRateValue(wt.ratePerM2 ? String(wt.ratePerM2) : "");
                          }}
                          className="text-xs font-medium px-2 py-1 rounded-md transition-colors cursor-pointer hover:bg-gris"
                        >
                          {wt.ratePerM2 ? (
                            <span className="text-gray-600">
                              ${wt.ratePerM2.toLocaleString("es-CL")}/m²
                            </span>
                          ) : (
                            <span className="text-amber-500">Sin tarifa — click para agregar</span>
                          )}
                        </button>
                      )}
                      {/* Qty badge */}
                      {qty > 0 && (
                        <div className="hidden md:flex rounded-full bg-gris px-2.5 py-1">
                          <span className="text-xs font-medium text-gray-600">{qty}</span>
                        </div>
                      )}
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label="Acciones de tipo de trabajo"
                            className="size-7 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                          >
                            <IconDots className="size-4 text-gray-400" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem
                            className="cursor-pointer"
                            onClick={() => {
                              setEditingWorkType(wt);
                              setWorkTypeDialogOpen(true);
                            }}
                          >
                            Editar
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            className="cursor-pointer text-red-600"
                            onClick={() => {
                              setDeletingWorkType(wt);
                              setDeleteWtDialogOpen(true);
                            }}
                          >
                            Eliminar
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          <button
            type="button"
            onClick={() => {
              setEditingWorkType(null);
              setWorkTypeDialogOpen(true);
            }}
            className="text-sm font-medium text-blue-600 hover:text-blue-700 hover:underline cursor-pointer"
          >
            Crear más +
          </button>
        </TabsContent>
      </Tabs>

      <Separator className="bg-gray-200" />

      {/* ─── KPIs Globales (al final) ─── */}
      <h2 className="text-4xl font-bold tracking-tight group-hover:underline ">
        Indicadores clave (KPIs)
      </h2>

      <PeriodFilter period={periodKpi} onPeriodChange={setPeriodKpi} />
      {dataLoading ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={`kpi-sk-${i}`} className="rounded-xl border border-gray-200 p-4 space-y-2">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-8 w-16" />
            </div>
          ))}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <KpiCard
              label="Proyectos"
              value={effectiveProjects.length}
              subtitle={`${activeProjects.length} activos`}
              onClick={() => openAnalytics("projects")}
            />
            <KpiCard
              label="Componentes fabricados"
              value={totalProd}
              subtitle={totalM2Prod > 0 ? `${totalM2Prod.toFixed(1)} m²` : "componentes"}
              onClick={() => openAnalytics("production")}
            />
            <KpiCard
              label="Componentes despachados"
              value={totalDisp}
              subtitle={totalM2Disp > 0 ? `${totalM2Disp.toFixed(1)} m²` : "componentes"}
            />
            <KpiCard
              label="Stock"
              value={totalProd - totalDisp}
              subtitle="Fabricado − despachado"
            />
            <KpiCard
              label="Tipologías"
              value={flatProducts.length}
              subtitle={`Objetivo: ${totalObjective} unidades`}
              onClick={() => openAnalytics("products")}
            />
            <KpiCard
              label="Costo fabricación"
              value={formatCLP(totalFabCost)}
              subtitle="Σ costo componentes × cantidad"
            />
            <KpiCard
              label="Facturado"
              value={formatCLP(totalInvoicedValue)}
              subtitle={`${totalInvoicedQty} componentes facturados`}
            />
            <KpiCard
              label="Valor despachos"
              value={formatCLP(totalDispValue)}
              subtitle="Total despachos (con precio)"
            />
            {totalCasasObjetivo > 0 && (
              <KpiCard
                label="Casas fabricadas"
                value={`${totalCasasFabricadas} / ${totalCasasObjetivo}`}
                subtitle={`${totalCasasObjetivo > 0 ? Math.round((totalCasasFabricadas / totalCasasObjetivo) * 100) : 0}% completado`}
              />
            )}
          </div>
        </>
      )}

      {/* ─── Dialogs ─── */}
      <DayDetailDialog
        open={dayDetailOpen}
        onOpenChange={setDayDetailOpen}
        date={wizardDate}
        prodEntries={effectiveProd}
        dispEntries={effectiveDisp}
        projectMap={projectMap}
        productMap={productMap}
        variableMap={variableMap}
        crewMap={crewMap}
        onAddEntry={handleAddFromDay}
        onEntriesChanged={handleEntriesChanged}
      />

      <EntryWizardDialog
        open={wizardOpen}
        onOpenChange={setWizardOpen}
        defaultDate={wizardDate}
        onSuccess={handleWizardSuccess}
      />

      <AnalyticsDrawer
        open={analyticsOpen}
        onOpenChange={setAnalyticsOpen}
        view={analyticsView}
        projects={effectiveProjects}
        allProducts={effectiveProducts}
        allVariables={effectiveVariables}
        prodEntries={effectiveProd}
        projectMap={projectMap}
      />

      <CreateProjectDialog open={createProjectOpen} onOpenChange={setCreateProjectOpen} />
      <CuadrillaDialog
        open={cuadrillaDialogOpen}
        onOpenChange={setCuadrillaDialogOpen}
        crew={editingCrew}
      />
      <DeleteCuadrillaDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        crew={deletingCrew}
      />
      <WorkTypeDialog
        open={workTypeDialogOpen}
        onOpenChange={setWorkTypeDialogOpen}
        workType={editingWorkType}
      />
      <DeleteWorkTypeDialog
        open={deleteWtDialogOpen}
        onOpenChange={setDeleteWtDialogOpen}
        workType={deletingWorkType}
      />
    </div>
  );
}
