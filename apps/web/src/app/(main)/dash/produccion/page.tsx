"use client";

import { DataTable } from "@/components/DataTable";
import { DeleteConfirmDialog } from "@/components/DeleteConfirmDialog";
import type { FilterDef } from "@/components/FilterDropdown";
import { KpiCard } from "@/components/KpiCard";
import { PageSkeleton } from "@/components/PageSkeleton";
import { formatDateShort } from "@/lib/format";
import type { ProductionEntry } from "@premade/types";
import { Button } from "@premade/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@premade/ui/components/dropdown-menu";
import { TooltipProvider } from "@premade/ui/components/tooltip";
import { IconDots, IconHammer } from "@tabler/icons-react";
import type { ColumnDef } from "@tanstack/react-table";
import { useCallback, useMemo, useState } from "react";
import { ProductionDrawer } from "./_components/ProductionDrawer";
import { useProduccionData } from "./_hooks/useProduccionData";

export default function ProduccionPage() {
  const {
    loading,
    entries,
    effectiveProjects,
    clientFilteredEntries,
    projectMap,
    crewMap,
    effectiveProductMap,
    effectiveVariableMap,
    effectiveVariableCodeMap,
    workTypeMap,
    kpis,
    projectFilter,
    handleProjectFilterChange,
    productFilter,
    handleProductFilterChange,
    variableFilter,
    handleVariableFilterChange,
    workTypeFilter,
    setWorkTypeFilter,
    crewFilter,
    setCrewFilter,
    typologyTreeOptions,
    allVariableOptions,
    allWorkTypeOptions,
    crewOptions,
    searchFilterFn,
    updateEntry,
    deleteEntry,
    handleRefresh,
    workTypes,
    crews,
  } = useProduccionData();

  // ─── UI state ─────────────────────────────────────────────
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editEntry, setEditEntry] = useState<ProductionEntry | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ProductionEntry | null>(null);
  const [deleteSubmitting, setDeleteSubmitting] = useState(false);

  function openCreateDrawer() {
    setEditEntry(null);
    setDrawerOpen(true);
  }

  const openEditDrawer = useCallback((entry: ProductionEntry) => {
    setEditEntry(entry);
    setDrawerOpen(true);
  }, []);

  // ─── Handlers ─────────────────────────────────────────────
  async function handleDeleteConfirm() {
    if (!deleteTarget) return;
    setDeleteSubmitting(true);
    const success = await deleteEntry(deleteTarget.id);
    setDeleteSubmitting(false);
    if (success) {
      setDeleteTarget(null);
      handleRefresh();
    }
  }

  // ─── Columns ──────────────────────────────────────────────
  const columns = useMemo<ColumnDef<ProductionEntry, unknown>[]>(
    () => [
      {
        accessorKey: "date",
        header: "Fecha",
        cell: ({ row }) => formatDateShort(row.original.date),
      },
      {
        accessorKey: "projectId",
        header: "Proyecto",
        cell: ({ row }) => projectMap[row.original.projectId] ?? row.original.projectId,
      },
      {
        accessorKey: "crewId",
        header: "Cuadrilla",
        cell: ({ row }) => crewMap[row.original.crewId] ?? row.original.crewId,
      },
      {
        accessorKey: "productId",
        header: "Tipología",
        cell: ({ row }) => (
          <span className="text-gray-600">
            {effectiveProductMap[row.original.productId] ?? "—"}
          </span>
        ),
      },
      {
        accessorKey: "variableId",
        header: "Componente",
        cell: ({ row }) => {
          const name = effectiveVariableMap[row.original.variableId] ?? "—";
          const code = effectiveVariableCodeMap[row.original.variableId];
          return (
            <span className="text-gray-600">
              {name}
              {code && <span className="text-gray-400 ml-1.5">{code}</span>}
            </span>
          );
        },
      },
      {
        accessorKey: "workTypeId",
        header: "Tipo trabajo",
        cell: ({ row }) => (
          <span className="text-gray-600">{workTypeMap[row.original.workTypeId] ?? "—"}</span>
        ),
      },
      { accessorKey: "quantity", header: "Cantidad" },
      {
        id: "actions",
        header: "",
        cell: ({ row }) => {
          const entry = row.original;
          return (
            <div className="text-right">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Acciones"
                    className="size-7 cursor-pointer transition-opacity"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <IconDots className="size-4 text-gray-400" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem
                    className="cursor-pointer"
                    onClick={(e) => {
                      e.stopPropagation();
                      openEditDrawer(entry);
                    }}
                  >
                    Editar
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    className="cursor-pointer text-red-600 focus:text-red-600"
                    onClick={(e) => {
                      e.stopPropagation();
                      setDeleteTarget(entry);
                    }}
                  >
                    Eliminar
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          );
        },
        enableSorting: false,
      },
    ],
    [
      projectMap,
      crewMap,
      effectiveProductMap,
      effectiveVariableMap,
      effectiveVariableCodeMap,
      workTypeMap,
      openEditDrawer,
    ]
  );

  // ─── Loadingggggg ──────────────────────────────────────────────
  if (loading && entries.length === 0) return <PageSkeleton showTitle showAction kpiCount={4} />;

  // ─── Render ───────────────────────────────────────────────
  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-3xl font-bold tracking-tight">Producción</h1>
        <Button onClick={openCreateDrawer} className="cursor-pointer">
          + Registrar producción
        </Button>
      </div>

      <TooltipProvider delayDuration={200}>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-1 mb-6">
          <KpiCard label="Hoy" value={kpis.todayTotal} tooltip="Componentes producidos hoy" />
          <KpiCard
            label="Esta semana"
            value={kpis.weekTotal}
            tooltip="Componentes producidos esta semana"
          />
          <KpiCard
            label="Total acumulado"
            value={kpis.allTotal}
            tooltip="Producción total acumulada"
          />
          <KpiCard
            label="Registros"
            value={kpis.totalEntries}
            tooltip="Cantidad de registros de producción"
          />
        </div>
      </TooltipProvider>

      <DataTable
        columns={columns}
        data={clientFilteredEntries}
        showPeriodFilter
        defaultSorting={[{ id: "date", desc: true }]}
        globalFilterFn={searchFilterFn}
        onRowClick={openEditDrawer}
        emptyIcon={<IconHammer className="size-8 text-gray-400" />}
        emptyTitle="Sin registros de producción"
        emptyDescription="Registra la primera producción para comenzar"
        emptyAction={
          <Button onClick={openCreateDrawer} className="cursor-pointer">
            Registrar producción
          </Button>
        }
        filters={
          [
            {
              key: "project",
              value: projectFilter,
              onChange: handleProjectFilterChange,
              placeholder: "Proyecto",
              allLabel: "Todos los proyectos",
              options: effectiveProjects.map((p) => ({ id: p.id, label: p.name })),
            },
            {
              key: "product",
              value: productFilter,
              onChange: handleProductFilterChange,
              placeholder: "Tipología",
              allLabel: "Todas las tipologías",
              options: typologyTreeOptions,
            },
            {
              key: "variable",
              value: variableFilter,
              onChange: handleVariableFilterChange,
              placeholder: "Componente",
              allLabel: "Todos los componentes",
              options: allVariableOptions,
              hidden: true,
            },
            {
              key: "workType",
              value: workTypeFilter,
              onChange: setWorkTypeFilter,
              placeholder: "Tipo trabajo",
              allLabel: "Todos los tipos",
              options: allWorkTypeOptions,
              hidden: true,
            },
            {
              key: "crew",
              value: crewFilter,
              onChange: setCrewFilter,
              placeholder: "Cuadrilla",
              allLabel: "Todas las cuadrillas",
              options: crewOptions,
            },
          ] satisfies FilterDef[]
        }
      />

      <ProductionDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        editEntry={editEntry}
        entries={entries}
        workTypes={workTypes}
        crews={crews}
        onUpdate={updateEntry}
        onDelete={deleteEntry}
        onSuccess={handleRefresh}
      />

      <DeleteConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Eliminar registro"
        onConfirm={handleDeleteConfirm}
        isSubmitting={deleteSubmitting}
      />
    </div>
  );
}
