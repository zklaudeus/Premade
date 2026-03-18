"use client";

import type { Project } from "@premade/types";
import { Button } from "@premade/ui/components/button";
import { Skeleton } from "@premade/ui/components/skeleton";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { ProyectoDrawer } from "../_components/ProyectoDrawer";
import { Estadisticas } from "./_components/Estadisticas";
import { Navegacion } from "./_components/Navegacion";
import { ProyectoInfo } from "./_components/ProyectoInfo";
import { Tipologias } from "./_components/Tipologias";
import { useProjectDetailData } from "./_hooks/useProjectDetailData";

export default function ProjectDetailPage() {
  const params = useParams();
  const router = useRouter();
  const projectId = params.projectId as string;

  const data = useProjectDetailData(projectId);
  const [editProjectOpen, setEditProjectOpen] = useState(false);

  // ── Loading state ──
  if (data.projectLoading && !data.project) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={`sk-${i}`} className="rounded-xl border border-gray-200 p-4 space-y-2">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-8 w-16" />
            </div>
          ))}
        </div>
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  // ── Not found ──
  if (!data.project) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <h3 className="text-lg font-medium mb-1">Proyecto no encontrado</h3>
        <p className="text-sm text-gray-500 mb-6">
          El proyecto que buscas no existe o fue eliminado
        </p>
        <Button onClick={() => router.push("/dash")} className="cursor-pointer">
          Volver al inicio
        </Button>
      </div>
    );
  }

  return (
    <div className="relative w-full min-h-[calc(100vh-3rem)]">
      {/* Split background — fixed fullscreen behind header */}
      <div className="fixed inset-0 flex -z-10 pointer-events-none" aria-hidden>
        <div className="w-[47.5%] bg-white" />
        <div className="w-[52.5%] bg-gris" />
      </div>

      {/* Content — centered max-w-4xl */}
      <div className="max-w-4xl mx-auto flex flex-col md:flex-row gap-6 px-4 max-md:px-6 py-8">
        {/* ── Left: Info + Stats ── */}
        <div className="md:w-[47%] md:sticky md:top-14 md:h-[calc(100vh-5rem)] md:overflow-y-auto eliminar-scrollbar py-2">
          <div className="space-y-5">
            <Navegacion projectName={data.project.name} />

            <ProyectoInfo
              project={data.project as Project}
              onEdit={() => setEditProjectOpen(true)}
            />

            <div className="h-px my-6 bg-gray-100" />

            <Estadisticas
              period={data.period}
              onPeriodChange={data.setPeriod}
              showComparison={data.showComparison}
              onShowComparisonChange={data.setShowComparison}
              statsProductFilter={data.statsProductFilter}
              statsVariableFilter={data.statsVariableFilter}
              onStatsProductChange={data.handleStatsProductChange}
              onStatsVariableChange={data.setStatsVariableFilter}
              statsProductOptions={data.statsProductOptions}
              statsVariableOptions={data.statsVariableOptions}
              kpis={data.projectKpis}
              changeProd={data.changeProd}
              changeDisp={data.changeDisp}
              changeStock={data.changeStock}
              effectiveProducts={data.effectiveProducts}
              effectiveVars={data.effectiveVars}
              effectiveVarsByProduct={data.effectiveVarsByProduct}
              totalCasasFab={data.totalCasasFab}
              totalCasasObj={data.totalCasasObj}
            />
          </div>
        </div>

        {/* ── Right: Tipologías ── */}
        <div className="md:w-1/2 py-2">
          <Tipologias
            projectId={data.projectId}
            products={data.effectiveProducts}
            productsLoading={data.productsLoading}
            varsByProduct={data.effectiveVarsByProduct}
            prodByVariable={data.prodByVariable}
            onToggleStatus={data.handleToggleStatus}
            onDeleteProduct={data.handleDeleteProduct}
            onDuplicateProduct={data.handleDuplicateProduct}
            onDrawerClose={data.loadVariables}
          />
        </div>
      </div>

      <ProyectoDrawer
        open={editProjectOpen}
        onOpenChange={setEditProjectOpen}
        project={data.project as Project}
      />
    </div>
  );
}
