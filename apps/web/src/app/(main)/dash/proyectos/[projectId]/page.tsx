"use client";

import type { Project } from "@premade/types";
import { Button } from "@premade/ui/components/button";
import { Skeleton } from "@premade/ui/components/skeleton";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@premade/ui/components/tooltip";
import { IconArrowsMaximize, IconArrowsMinimize } from "@tabler/icons-react";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { ProyectoDrawer } from "../_components/ProyectoDrawer";
import { Estadisticas } from "./_components/Estadisticas";
import { ProyectoInfo } from "./_components/ProyectoInfo";
import { Tipologias } from "./_components/Tipologias";
import { useProjectDetailData } from "./_hooks/useProjectDetailData";

export default function ProjectDetailPage() {
  const params = useParams();
  const router = useRouter();
  const projectId = params.projectId as string;

  const data = useProjectDetailData(projectId);
  const [editProjectOpen, setEditProjectOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);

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
        <div
          className="bg-white transition-all duration-500 ease-in-out"
          style={{ width: expanded ? "0%" : "47.5%" }}
        />
        <div
          className="bg-gris transition-all duration-500 ease-in-out"
          style={{ width: expanded ? "100%" : "52.5%" }}
        />
      </div>

      {/* Content */}
      <div className="max-w-4xl mx-auto px-4 max-md:px-6 py-8">
        <div
          className="grid transition-all duration-500 ease-in-out"
          style={{
            gridTemplateColumns: expanded ? "0fr 1fr" : "1fr 1fr",
            gap: expanded ? 0 : "1.5rem",
          }}
        >
          {/* ── Left: Info + Stats ── */}
          <div
            className="md:sticky md:top-14 md:h-[calc(100vh-5rem)] md:overflow-y-auto eliminar-scrollbar py-2 min-w-0 overflow-hidden transition-opacity duration-500 ease-in-out"
            style={{ opacity: expanded ? 0 : 1 }}
          >
            <div className="space-y-5">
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
          <div className="min-w-0 py-2">
            {/* Expand/collapse toggle */}
            <div className="flex justify-start mb-2">
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-7 cursor-pointer"
                      onClick={() => setExpanded((prev) => !prev)}
                    >
                      {expanded ? (
                        <IconArrowsMinimize className="size-4 text-gray-400" />
                      ) : (
                        <IconArrowsMaximize className="size-4 text-gray-400" />
                      )}
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>{expanded ? "Reducir" : "Ampliar"}</TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>
            <Tipologias
              expanded={expanded}
              projectId={data.projectId}
              products={data.effectiveProducts}
              productsLoading={data.productsLoading}
              varsByProduct={data.effectiveVarsByProduct}
              prodByVariable={data.totalProdByVariable}
              dispByVariable={data.dispByVariable}
              purchaseOrderPrice={(data.project as any)?.purchaseOrderPrice}
              onToggleStatus={data.handleToggleStatus}
              onDeleteProduct={data.handleDeleteProduct}
              onDuplicateProduct={data.handleDuplicateProduct}
              onDrawerClose={data.loadVariables}
              onUpdateProductVariables={data.updateProductVariables}
            />
          </div>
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
