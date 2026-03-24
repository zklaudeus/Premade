"use client";

import { KpiCard } from "@/components/KpiCard";
import { PageSkeleton } from "@/components/PageSkeleton";
import { PeriodFilter } from "@/components/PeriodFilter";
import { formatCLP } from "@/lib/format";
import { useCrewStore } from "@/stores/crew-store";
import { useWorkerStore } from "@/stores/worker-store";
import type { Crew, WorkType } from "@premade/types";
import { Button } from "@premade/ui/components/button";
import { Separator } from "@premade/ui/components/separator";
import { Skeleton } from "@premade/ui/components/skeleton";
import { TooltipProvider } from "@premade/ui/components/tooltip";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { DeleteWorkTypeDialog } from "../_components/DeleteWorkTypeDialog";
import { WorkTypeDialog } from "../_components/WorkTypeDialog";
import { WorkTypesTab } from "../_components/WorkTypesTab";
import { CrewDetailDrawer } from "./_components/CrewDetailDrawer";
import { CrewTable } from "./_components/CrewTable";
import { CuadrillaDialog } from "./_components/CuadrillaDialog";
import { DeleteCuadrillaDialog } from "./_components/DeleteCuadrillaDialog";
import { PersonalSection } from "./_components/PersonalSection";
import { useCuadrillasData } from "./_hooks/useCuadrillasData";

export default function CuadrillasPage() {
  const {
    crewsLoading,
    workTypesLoading,
    dataLoading,
    effectiveCrews,
    effectiveWorkTypes,
    filteredProd,
    effectiveVariables,
    workTypeMap,
    workTypeRateMap,
    varWorkTypeMap,
    varM2Map,
    periodKpi,
    setPeriodKpi,
    prodByWorkType,
    m2ByWorkType,
    totalProduced,
    totalM2,
    totalPayment,
    createCrew,
    updateWorkType,
  } = useCuadrillasData();

  // ─── Workers ────────────────────────────────────────────────
  const {
    workers,
    loading: workersLoading,
    fetchWorkers,
    createWorker,
    updateWorker: updateWorkerFn,
    deleteWorker: deleteWorkerFn,
  } = useWorkerStore();
  const { addCrewMember, removeCrewMember } = useCrewStore();

  useEffect(() => {
    fetchWorkers();
  }, [fetchWorkers]);

  // ─── Cuadrilla dialogs ────────────────────────────────────
  const [cuadrillaDialogOpen, setCuadrillaDialogOpen] = useState(false);
  const [editingCrewId, setEditingCrewId] = useState<string | null>(null);
  const editingCrew = editingCrewId
    ? (effectiveCrews.find((c) => c.id === editingCrewId) ?? null)
    : null;
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingCrew, setDeletingCrew] = useState<Crew | null>(null);

  // ─── WorkType dialogs ─────────────────────────────────────
  const [workTypeDialogOpen, setWorkTypeDialogOpen] = useState(false);
  const [editingWorkType, setEditingWorkType] = useState<WorkType | null>(null);
  const [deleteWtDialogOpen, setDeleteWtDialogOpen] = useState(false);
  const [deletingWorkType, setDeletingWorkType] = useState<WorkType | null>(null);

  // ─── Crew detail drawer ───────────────────────────────────
  const [detailCrew, setDetailCrew] = useState<Crew | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  const variableDetailMap = useMemo(() => {
    const m = new Map<string, { m2?: number; name?: string }>();
    for (const v of effectiveVariables) m.set(v.id, { m2: v.m2, name: v.name });
    return m;
  }, [effectiveVariables]);

  if (crewsLoading && effectiveCrews.length === 0) return <PageSkeleton showTitle showAction />;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight">Cuadrillas</h1>
        <Button
          onClick={() => {
            setEditingCrewId(null);
            setCuadrillaDialogOpen(true);
          }}
          className="cursor-pointer"
        >
          + Crear cuadrilla
        </Button>
      </div>

      {/* KPIs */}
      <div className="max-w-4xl space-y-3">
        <PeriodFilter period={periodKpi} onPeriodChange={setPeriodKpi} />

        {dataLoading ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-1">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={`kpi-sk-${i}`} className="py-2 space-y-1.5">
                <Skeleton className="h-4 w-20" />
                <Skeleton className="h-6 w-14" />
              </div>
            ))}
          </div>
        ) : (
          <TooltipProvider delayDuration={200}>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-1">
              <KpiCard
                label="Cuadrillas"
                value={effectiveCrews.length}
                tooltip="Total de cuadrillas registradas"
              />
              <KpiCard
                label="Componentes producidos"
                value={totalProduced}
                tooltip="Total producido por todas las cuadrillas"
              />
              <KpiCard
                label="m² producidos"
                value={`${totalM2.toLocaleString("es-CL")} m²`}
                tooltip="Total de metros cuadrados producidos"
              />
              <KpiCard
                label="Pago estimado"
                value={formatCLP(totalPayment)}
                tooltip="Suma de pagos estimados a todas las cuadrillas"
              />
            </div>
          </TooltipProvider>
        )}
      </div>

      {/* Crew list */}
      {crewsLoading || dataLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      ) : (
        <>
          <CrewTable
            crews={effectiveCrews}
            prodEntries={filteredProd}
            varM2Map={varM2Map}
            varWorkTypeMap={varWorkTypeMap}
            workTypeRateMap={workTypeRateMap}
            onRowClick={(c) => {
              const full = effectiveCrews.find((cr) => cr.id === c.id) ?? null;
              setDetailCrew(full);
              setDetailOpen(true);
            }}
            onEdit={(c) => {
              setEditingCrewId(c.id);
              setCuadrillaDialogOpen(true);
            }}
            onDelete={(c) => {
              setDeletingCrew(c as Crew);
              setDeleteDialogOpen(true);
            }}
            onDuplicate={async (c) => {
              await createCrew({ name: `${c.name} (copia)` });
              toast.success("Cuadrilla duplicada");
            }}
          />
          {effectiveCrews.length === 0 && (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <h3 className="text-lg font-medium mb-1">Sin cuadrillas</h3>
              <p className="text-sm text-gray-500 mb-6 max-w-[20rem]">
                Crea tu primera cuadrilla para comenzar a registrar producción
              </p>
              <Button
                onClick={() => {
                  setEditingCrewId(null);
                  setCuadrillaDialogOpen(true);
                }}
                className="cursor-pointer"
              >
                Crear cuadrilla
              </Button>
            </div>
          )}
          {effectiveCrews.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setEditingCrewId(null);
                setCuadrillaDialogOpen(true);
              }}
              className="text-sm font-medium text-gray-500 hover:text-gray-700 hover:underline cursor-pointer transition-colors"
            >
              Crear cuadrilla +
            </button>
          )}
        </>
      )}

      {/* Separator + Work types */}
      <Separator className="bg-gray-200" />

      <div className="mt-14">
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-3xl font-bold">Tipos de trabajo</h2>
          <Button
            onClick={() => {
              setEditingWorkType(null);
              setWorkTypeDialogOpen(true);
            }}
            className="cursor-pointer"
          >
            + Crear trabajo
          </Button>
        </div>
        <WorkTypesTab
          workTypes={effectiveWorkTypes}
          prodByWorkType={prodByWorkType}
          m2ByWorkType={m2ByWorkType}
          loading={workTypesLoading}
          onUpdateRate={async (id, name, rate) => {
            await updateWorkType({ id, name, ratePerM2: rate });
          }}
          onEdit={(wt) => {
            setEditingWorkType(wt);
            setWorkTypeDialogOpen(true);
          }}
          onDelete={(wt) => {
            setDeletingWorkType(wt);
            setDeleteWtDialogOpen(true);
          }}
          onCreate={() => {
            setEditingWorkType(null);
            setWorkTypeDialogOpen(true);
          }}
        />
      </div>

      {/* Separator + Personal */}
      <Separator className="bg-gray-200" />

      <div className="mt-14">
        <PersonalSection
          crews={effectiveCrews}
          workers={workers}
          workersLoading={workersLoading}
          onCreateWorker={createWorker}
          onUpdateWorker={updateWorkerFn}
          onDeleteWorker={deleteWorkerFn}
          onAddMember={async (crewId, workerId) => {
            const today = new Date().toISOString().slice(0, 10);
            await addCrewMember({ crewId, workerId, startDate: today });
          }}
          onRemoveMember={async (crewId, workerId) => {
            await removeCrewMember(crewId, workerId);
          }}
        />
      </div>

      {/* Dialogs */}
      <CrewDetailDrawer
        open={detailOpen}
        onOpenChange={setDetailOpen}
        crew={detailCrew}
        workers={workers}
        prodEntries={filteredProd}
        variableMap={variableDetailMap}
        workTypeMap={workTypeMap}
        workTypeRateMap={workTypeRateMap}
        varWorkTypeMap={varWorkTypeMap}
      />
      <CuadrillaDialog
        open={cuadrillaDialogOpen}
        onOpenChange={setCuadrillaDialogOpen}
        crew={editingCrew}
        workers={workers}
        onAddMember={async (crewId, workerId) => {
          const today = new Date().toISOString().slice(0, 10);
          await addCrewMember({ crewId, workerId, startDate: today });
        }}
        onRemoveMember={async (crewId, workerId) => {
          await removeCrewMember(crewId, workerId);
        }}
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
