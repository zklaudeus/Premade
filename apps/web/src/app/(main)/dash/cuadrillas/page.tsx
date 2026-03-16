"use client";

import { PageSkeleton } from "@/components/PageSkeleton";
import type { Crew, WorkType } from "@premade/types";
import { Button } from "@premade/ui/components/button";
import { Skeleton } from "@premade/ui/components/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@premade/ui/components/tabs";
import { useState } from "react";
import { toast } from "sonner";
import { CrewAnalytics } from "../_components/CrewAnalytics";
import { DeleteWorkTypeDialog } from "../_components/DeleteWorkTypeDialog";
import { WorkTypeDialog } from "../_components/WorkTypeDialog";
import { WorkTypesTab } from "../_components/WorkTypesTab";
import { CuadrillaDialog } from "./_components/CuadrillaDialog";
import { DeleteCuadrillaDialog } from "./_components/DeleteCuadrillaDialog";
import { useCuadrillasData } from "./_hooks/useCuadrillasData";

const TAB_CLASS =
  "rounded-none border-b-2 border-transparent data-[state=active]:border-black data-[state=active]:shadow-none px-1 pb-2 text-sm font-medium cursor-pointer";

export default function CuadrillasPage() {
  const {
    crewsLoading,
    workTypesLoading,
    dataLoading,
    effectiveCrews,
    effectiveWorkTypes,
    effectiveProd,
    effectiveVariables,
    projectMap,
    productMap,
    workTypeMap,
    workTypeRateMap,
    varWorkTypeMap,
    prodByWorkType,
    m2ByWorkType,
    createCrew,
    updateWorkType,
  } = useCuadrillasData();

  // ─── Cuadrilla dialogs ────────────────────────────────────
  const [cuadrillaDialogOpen, setCuadrillaDialogOpen] = useState(false);
  const [editingCrew, setEditingCrew] = useState<Crew | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingCrew, setDeletingCrew] = useState<Crew | null>(null);

  // ─── WorkType dialogs ─────────────────────────────────────
  const [workTypeDialogOpen, setWorkTypeDialogOpen] = useState(false);
  const [editingWorkType, setEditingWorkType] = useState<WorkType | null>(null);
  const [deleteWtDialogOpen, setDeleteWtDialogOpen] = useState(false);
  const [deletingWorkType, setDeletingWorkType] = useState<WorkType | null>(null);

  if (crewsLoading && effectiveCrews.length === 0) return <PageSkeleton showTitle showAction />;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-3xl font-bold tracking-tight">Cuadrillas</h1>
        <Button
          onClick={() => {
            setEditingCrew(null);
            setCuadrillaDialogOpen(true);
          }}
          className="cursor-pointer"
        >
          + Crear cuadrilla
        </Button>
      </div>

      <Tabs defaultValue="cuadrillas">
        <TabsList className="bg-transparent border-b border-gray-200 rounded-none flex-1 justify-start gap-4 px-0 h-auto pb-0">
          <TabsTrigger value="cuadrillas" className={TAB_CLASS}>
            Cuadrillas
          </TabsTrigger>
          <TabsTrigger value="trabajos" className={TAB_CLASS}>
            Tipos de trabajo
          </TabsTrigger>
        </TabsList>

        <TabsContent value="cuadrillas" className="pt-4">
          {crewsLoading || dataLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : (
            <>
              <CrewAnalytics
                crews={effectiveCrews}
                prodEntries={effectiveProd}
                allVariables={effectiveVariables}
                projectMap={projectMap}
                productMap={productMap}
                workTypeMap={workTypeMap}
                workTypeRateMap={workTypeRateMap}
                varWorkTypeMap={varWorkTypeMap}
                onEditCrew={(c) => {
                  setEditingCrew(c as Crew);
                  setCuadrillaDialogOpen(true);
                }}
                onDeleteCrew={(c) => {
                  setDeletingCrew(c as Crew);
                  setDeleteDialogOpen(true);
                }}
                onDuplicateCrew={async (c) => {
                  await createCrew({ name: `${c.name} (copia)` });
                  toast.success("Cuadrilla duplicada");
                }}
              />
              <button
                type="button"
                onClick={() => {
                  setEditingCrew(null);
                  setCuadrillaDialogOpen(true);
                }}
                className="mt-3 text-sm font-medium text-gray-500 hover:text-gray-700 hover:underline cursor-pointer transition-colors"
              >
                Crear cuadrilla +
              </button>
            </>
          )}
        </TabsContent>

        <TabsContent value="trabajos">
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
        </TabsContent>
      </Tabs>

      {/* Dialogs */}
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
