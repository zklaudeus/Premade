"use client";

import { Calendar } from "@/components/Calendar";
import { DayDetailDialog } from "@/components/DayDetailDialog";
import { EntryWizardDialog } from "@/components/EntryWizardDialog";
import type { Crew, WorkType } from "@premade/types";
import { Separator } from "@premade/ui/components/separator";
import { Skeleton } from "@premade/ui/components/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@premade/ui/components/tabs";
import {
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
  Tooltip as UiTooltip,
} from "@premade/ui/components/tooltip";
import { IconChartArea, IconPlus, IconTable } from "@tabler/icons-react";
import { format } from "date-fns";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { AnalyticsDrawer, type AnalyticsView } from "./_components/AnalyticsDrawer";
import { CreateProjectDialog } from "./_components/CreateProjectDialog";
import { CrewAnalytics } from "./_components/CrewAnalytics";
import { CuadrillaDialog } from "./_components/CuadrillaDialog";
import { DeleteCuadrillaDialog } from "./_components/DeleteCuadrillaDialog";
import { DeleteWorkTypeDialog } from "./_components/DeleteWorkTypeDialog";
import { DespachosTab } from "./_components/DespachosTab";
import { GeneralTab } from "./_components/GeneralTab";
import { KpiSection } from "./_components/KpiSection";
import { ProduccionTab } from "./_components/ProduccionTab";
import { WorkTypesTab } from "./_components/WorkTypesTab";
import { WorkTypeDialog } from "./_components/WorkTypeDialog";
import { useDashboardData } from "./_hooks/useDashboardData";

const TAB_CLASS =
  "rounded-none border-b-2 border-transparent data-[state=active]:border-black data-[state=active]:shadow-none px-1 pb-2 text-sm font-medium cursor-pointer";

export default function DashPage() {
  const {
    projectsLoading, crewsLoading, workTypesLoading, dataLoading,
    effectiveProjects, effectiveCrews, effectiveWorkTypes,
    effectiveProd, effectiveDisp, effectiveProducts, effectiveVariables, flatProducts,
    crewMap, projectMap, productMap, variableMap,
    workTypeMap, workTypeRateMap, varWorkTypeMapEffective,
    activityDates, dayActivityMap,
    periodKpi, setPeriodKpi,
    activeProjects, totalProd, totalDisp, totalObjective,
    totalM2Prod, totalM2Disp, totalFabCost,
    totalInvoicedQty, totalInvoicedValue, totalDispValue,
    casasFabricadas, casasByProject, totalCasasFabricadas, totalCasasObjetivo,
    prodByWorkType, m2ByWorkType,
    fetchProdEntries, fetchDispEntries, createCrew, updateWorkType,
    useMock, isDev, toggleMock,
  } = useDashboardData();

  // ─── UI state ─────────────────────────────────────────────
  const [viewMode, setViewMode] = useState<"table" | "chart">("chart");
  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizardDate, setWizardDate] = useState<Date>(new Date());
  const [dayDetailOpen, setDayDetailOpen] = useState(false);
  const [createProjectOpen, setCreateProjectOpen] = useState(false);
  const [analyticsOpen, setAnalyticsOpen] = useState(false);
  const [analyticsView, setAnalyticsView] = useState<AnalyticsView>("production");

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

  // ─── Handlers ─────────────────────────────────────────────
  function handleDayClick(date: Date) {
    setWizardDate(date);
    if (activityDates.has(format(date, "yyyy-MM-dd"))) setDayDetailOpen(true);
    else setWizardOpen(true);
  }

  function handleTableRowClick(dateStr: string) {
    setWizardDate(new Date(`${dateStr}T12:00:00`));
    setDayDetailOpen(true);
  }

  function handleRefreshEntries() {
    fetchProdEntries();
    fetchDispEntries();
  }

  function openAnalytics(view: AnalyticsView) {
    setAnalyticsView(view);
    setAnalyticsOpen(true);
  }

  // ─── Render ───────────────────────────────────────────────
  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <button type="button" onClick={() => setCreateProjectOpen(true)}
          className="flex items-center gap-3 cursor-pointer group">
          <h2 className="text-4xl font-bold tracking-tight group-hover:underline">Crear nuevo proyecto</h2>
          <div className="bg-gris p-2 hover:text-black flex items-center justify-center rounded-full">
            <IconPlus className="size-5 text-gray-600" />
          </div>
        </button>
        {isDev && (
          <button type="button" onClick={toggleMock}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
              useMock ? "bg-violet-100 text-violet-700 border border-violet-300" : "bg-gris text-gray-500 border border-gray-200"
            }`}>
            <span className={`size-2 rounded-full ${useMock ? "bg-violet-500" : "bg-gray-300"}`} />
            Mock data
          </button>
        )}
      </div>

      {/* Project list */}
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
              <Link key={project.id} href={`/dash/proyectos/${project.id}`}
                className="flex items-center gap-3 text-xl font-bold text-black hover:underline transition-colors py-0.5 cursor-pointer">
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

      {/* Today summary */}
      {(() => {
        const today = dayActivityMap.get(format(new Date(), "yyyy-MM-dd"));
        const p = today?.production ?? 0;
        const d = today?.dispatch ?? 0;
        return (
          <div className="flex items-center gap-6 py-2">
            <span className="text-sm font-medium text-gray-400">Hoy</span>
            <span className="text-sm font-medium">{p} producidos</span>
            <span className="text-sm font-medium">{d} despachados</span>
            <span className="text-sm font-medium text-gray-500">Stock del día: {p - d}</span>
          </div>
        );
      })()}

      <Calendar onDayClick={handleDayClick} activityDates={activityDates} dayActivityMap={dayActivityMap} />

      <Separator className="bg-gray-200" />

      {/* Tabs */}
      <Tabs defaultValue="general">
        <div className="flex items-center justify-between">
          <TabsList className="bg-transparent border-b border-gray-200 rounded-none flex-1 justify-start gap-4 px-0 h-auto pb-0 flex-wrap">
            <TabsTrigger value="general" className={TAB_CLASS}>General</TabsTrigger>
            <TabsTrigger value="produccion" className={TAB_CLASS}>Producción</TabsTrigger>
            <TabsTrigger value="despachos" className={TAB_CLASS}>Despachos</TabsTrigger>
            <TabsTrigger value="cuadrillas" className={TAB_CLASS}>Cuadrillas</TabsTrigger>
            <TabsTrigger value="trabajos" className={TAB_CLASS}>Tipos de trabajo</TabsTrigger>
          </TabsList>
          <TooltipProvider delayDuration={200}>
            <div className="flex items-center gap-0.5 bg-gris rounded-lg p-0.5 mb-1 ml-3 shrink-0">
              <UiTooltip>
                <TooltipTrigger asChild>
                  <button type="button" onClick={() => setViewMode("chart")} aria-label="Ver gráfico"
                    className={`p-1.5 rounded-md transition-colors cursor-pointer ${viewMode === "chart" ? "bg-white shadow-sm" : "hover:bg-gray-200/50"}`}>
                    <IconChartArea className="size-4 text-gray-600" />
                  </button>
                </TooltipTrigger>
                <TooltipContent>Ver gráfico</TooltipContent>
              </UiTooltip>
              <UiTooltip>
                <TooltipTrigger asChild>
                  <button type="button" onClick={() => setViewMode("table")} aria-label="Ver tabla"
                    className={`p-1.5 rounded-md transition-colors cursor-pointer ${viewMode === "table" ? "bg-white shadow-sm" : "hover:bg-gray-200/50"}`}>
                    <IconTable className="size-4 text-gray-600" />
                  </button>
                </TooltipTrigger>
                <TooltipContent>Ver tabla</TooltipContent>
              </UiTooltip>
            </div>
          </TooltipProvider>
        </div>

        <TabsContent value="general">
          <GeneralTab viewMode={viewMode} effectiveProd={effectiveProd} effectiveDisp={effectiveDisp}
            projectMap={projectMap} productMap={productMap} variableMap={variableMap} crewMap={crewMap}
            casasFabricadas={casasFabricadas} casasByProject={casasByProject}
            totalCasasFab={totalCasasFabricadas} totalCasasObj={totalCasasObjetivo}
            onRowClick={handleTableRowClick} />
        </TabsContent>

        <TabsContent value="produccion">
          <ProduccionTab viewMode={viewMode} effectiveProd={effectiveProd}
            projectMap={projectMap} productMap={productMap} variableMap={variableMap} crewMap={crewMap}
            onRowClick={handleTableRowClick} />
        </TabsContent>

        <TabsContent value="despachos">
          <DespachosTab viewMode={viewMode} effectiveDisp={effectiveDisp}
            projectMap={projectMap} productMap={productMap} variableMap={variableMap}
            onRowClick={handleTableRowClick} />
        </TabsContent>

        <TabsContent value="cuadrillas" className="pt-4">
          {crewsLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-5 w-36" />
            </div>
          ) : (
            <>
              <CrewAnalytics crews={effectiveCrews} prodEntries={effectiveProd}
                allVariables={effectiveVariables} projectMap={projectMap} productMap={productMap}
                workTypeMap={workTypeMap} workTypeRateMap={workTypeRateMap} varWorkTypeMap={varWorkTypeMapEffective}
                onEditCrew={(c) => { setEditingCrew(c as Crew); setCuadrillaDialogOpen(true); }}
                onDeleteCrew={(c) => { setDeletingCrew(c as Crew); setDeleteDialogOpen(true); }}
                onDuplicateCrew={async (c) => { await createCrew({ name: `${c.name} (copia)` }); toast.success("Cuadrilla duplicada"); }} />
              <button type="button"
                onClick={() => { setEditingCrew(null); setCuadrillaDialogOpen(true); }}
                className="mt-3 text-sm font-medium text-blue-600 hover:text-blue-700 hover:underline cursor-pointer">
                Crear cuadrilla +
              </button>
            </>
          )}
        </TabsContent>

        <TabsContent value="trabajos">
          <WorkTypesTab workTypes={effectiveWorkTypes} prodByWorkType={prodByWorkType} m2ByWorkType={m2ByWorkType}
            loading={workTypesLoading}
            onUpdateRate={async (id, name, rate) => { await updateWorkType({ id, name, ratePerM2: rate }); }}
            onEdit={(wt) => { setEditingWorkType(wt); setWorkTypeDialogOpen(true); }}
            onDelete={(wt) => { setDeletingWorkType(wt); setDeleteWtDialogOpen(true); }}
            onCreate={() => { setEditingWorkType(null); setWorkTypeDialogOpen(true); }} />
        </TabsContent>
      </Tabs>

      <Separator className="bg-gray-200" />

      <h2 className="text-4xl font-bold tracking-tight">Indicadores clave (KPIs)</h2>

      <KpiSection period={periodKpi} onPeriodChange={setPeriodKpi} loading={dataLoading}
        projectCount={effectiveProjects.length} activeProjectCount={activeProjects.length}
        totalProd={totalProd} totalDisp={totalDisp}
        totalM2Prod={totalM2Prod} totalM2Disp={totalM2Disp}
        typologyCount={flatProducts.length} totalObjective={totalObjective}
        totalFabCost={totalFabCost}
        totalInvoicedValue={totalInvoicedValue} totalInvoicedQty={totalInvoicedQty}
        totalDispValue={totalDispValue}
        totalCasasFab={totalCasasFabricadas} totalCasasObj={totalCasasObjetivo}
        onAnalytics={openAnalytics} />

      {/* Dialogs */}
      <DayDetailDialog open={dayDetailOpen} onOpenChange={setDayDetailOpen} date={wizardDate}
        prodEntries={effectiveProd} dispEntries={effectiveDisp}
        projectMap={projectMap} productMap={productMap} variableMap={variableMap} crewMap={crewMap}
        onAddEntry={() => { setDayDetailOpen(false); setWizardOpen(true); }}
        onEntriesChanged={handleRefreshEntries} />
      <EntryWizardDialog open={wizardOpen} onOpenChange={setWizardOpen}
        defaultDate={wizardDate} onSuccess={handleRefreshEntries} />
      <AnalyticsDrawer open={analyticsOpen} onOpenChange={setAnalyticsOpen} view={analyticsView}
        projects={effectiveProjects} allProducts={effectiveProducts} allVariables={effectiveVariables}
        prodEntries={effectiveProd} projectMap={projectMap} />
      <CreateProjectDialog open={createProjectOpen} onOpenChange={setCreateProjectOpen} />
      <CuadrillaDialog open={cuadrillaDialogOpen} onOpenChange={setCuadrillaDialogOpen} crew={editingCrew} />
      <DeleteCuadrillaDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen} crew={deletingCrew} />
      <WorkTypeDialog open={workTypeDialogOpen} onOpenChange={setWorkTypeDialogOpen} workType={editingWorkType} />
      <DeleteWorkTypeDialog open={deleteWtDialogOpen} onOpenChange={setDeleteWtDialogOpen} workType={deletingWorkType} />
    </div>
  );
}
