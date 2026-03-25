"use client";

import { DataTable } from "@/components/DataTable";
import { DeleteConfirmDialog } from "@/components/DeleteConfirmDialog";
import { EntryWizardDialog } from "@/components/EntryWizardDialog";
import type { FilterDef } from "@/components/FilterDropdown";
import { GuideDetailDrawer } from "@/components/GuideDetailDrawer";
import { KpiCard } from "@/components/KpiCard";
import { PageSkeleton } from "@/components/PageSkeleton";
import { formatDateShort } from "@/lib/format";
import type { DispatchEntry } from "@premade/types";
import { Badge } from "@premade/ui/components/badge";
import { Button } from "@premade/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@premade/ui/components/dropdown-menu";
import { TooltipProvider } from "@premade/ui/components/tooltip";
import { IconDots, IconTruck } from "@tabler/icons-react";
import type { ColumnDef } from "@tanstack/react-table";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { EditDispatchDialog } from "./_components/EditDispatchDialog";
import { useDespachosData } from "./_hooks/useDespachosData";

export default function DespachosPage() {
  const {
    loading,
    entries,
    effectiveProjects,
    clientFilteredEntries,
    projectMap,
    effectiveProductMap,
    effectiveVariableMap,
    effectiveVariableCodeMap,
    effectiveVariablePriceMap,
    kpis,
    guideFilter,
    projectFilter,
    handleProjectFilterChange,
    productFilter,
    handleProductFilterChange,
    variableFilter,
    setVariableFilter,
    productOptions,
    variableOptions,
    searchFilterFn,
    updateEntry,
    deleteEntry,
    handleRefresh,
  } = useDespachosData();

  const router = useRouter();

  // ─── UI state ─────────────────────────────────────────────
  const [wizardOpen, setWizardOpen] = useState(false);
  const [editEntry, setEditEntry] = useState<DispatchEntry | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DispatchEntry | null>(null);
  const [deleteSubmitting, setDeleteSubmitting] = useState(false);
  const [selectedGuide, setSelectedGuide] = useState<string | null>(null);
  const [guideDrawerOpen, setGuideDrawerOpen] = useState(false);

  // Build variable map with { name, code, price } for the guide drawer
  const guideVariableMap = useMemo(() => {
    const m: Record<string, { name: string; code: string; price: number }> = {};
    for (const [id, name] of Object.entries(effectiveVariableMap)) {
      m[id] = {
        name,
        code: effectiveVariableCodeMap[id] ?? "",
        price: effectiveVariablePriceMap[id] ?? 0,
      };
    }
    return m;
  }, [effectiveVariableMap, effectiveVariableCodeMap, effectiveVariablePriceMap]);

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
  const columns = useMemo<ColumnDef<DispatchEntry, unknown>[]>(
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
      { accessorKey: "quantity", header: "Cantidad" },
      {
        accessorKey: "destination",
        header: "Destino",
        cell: ({ row }) => <span className="text-gray-600">{row.original.destination || "—"}</span>,
      },
      {
        accessorKey: "guideNumber",
        header: "N° Guía",
        cell: ({ row }) => <span className="text-gray-600">{row.original.guideNumber || "—"}</span>,
      },
      {
        accessorKey: "invoiced",
        header: "Facturado",
        cell: ({ row }) => (
          <Badge
            className={
              row.original.invoiced
                ? "bg-green-50 text-green-700 border-green-200"
                : "bg-gray-100 text-gray-500 border-gray-200"
            }
          >
            {row.original.invoiced ? "Sí" : "No"}
          </Badge>
        ),
      },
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
                      setEditEntry(entry);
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
    [projectMap, effectiveProductMap, effectiveVariableMap, effectiveVariableCodeMap]
  );

  // ─── Loading ──────────────────────────────────────────────
  if (loading && entries.length === 0) return <PageSkeleton showTitle showAction kpiCount={3} />;

  // ─── Render ───────────────────────────────────────────────
  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-3xl font-bold tracking-tight">Despachos</h1>
        <Button onClick={() => setWizardOpen(true)} className="cursor-pointer">
          + Registrar despacho
        </Button>
      </div>

      {guideFilter && (
        <div className="flex items-center gap-3 mb-4 bg-gris rounded-xl px-4 py-2.5">
          <span className="text-sm font-medium text-gray-600">
            Filtrando por guías: {[...guideFilter].join(", ")}
          </span>
          <button
            type="button"
            onClick={() => router.replace("/dash/despachos")}
            className="text-xs font-medium text-gray-500 hover:text-gray-900 transition-colors cursor-pointer ml-auto"
          >
            Limpiar filtro
          </button>
        </div>
      )}

      <TooltipProvider delayDuration={200}>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-x-6 gap-y-1 mb-6">
          <KpiCard label="Hoy" value={kpis.todayTotal} tooltip="Componentes despachados hoy" />
          <KpiCard
            label="Esta semana"
            value={kpis.weekTotal}
            tooltip="Componentes despachados esta semana"
          />
          <KpiCard
            label="Total acumulado"
            value={kpis.allTotal}
            tooltip="Despachos totales acumulados"
          />
        </div>
      </TooltipProvider>

      <DataTable
        columns={columns}
        data={clientFilteredEntries}
        showPeriodFilter
        defaultSorting={[{ id: "date", desc: true }]}
        globalFilterFn={searchFilterFn}
        onRowClick={(entry) => {
          if (entry.guideNumber) {
            setSelectedGuide(entry.guideNumber);
            setGuideDrawerOpen(true);
          }
        }}
        emptyIcon={<IconTruck className="size-8 text-gray-400" />}
        emptyTitle="Sin registros de despacho"
        emptyDescription="Registra el primer despacho para comenzar"
        emptyAction={
          <Button onClick={() => setWizardOpen(true)} className="cursor-pointer">
            Registrar despacho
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
              options: productOptions,
            },
            {
              key: "variable",
              value: variableFilter,
              onChange: setVariableFilter,
              placeholder: "Componente",
              allLabel: "Todos los componentes",
              options: variableOptions,
            },
          ] satisfies FilterDef[]
        }
      />

      <EntryWizardDialog
        open={wizardOpen}
        onOpenChange={setWizardOpen}
        defaultEntryType="despacho"
        onSuccess={handleRefresh}
      />

      <EditDispatchDialog
        entry={editEntry}
        onClose={() => setEditEntry(null)}
        productMap={effectiveProductMap}
        variableMap={effectiveVariableMap}
        variableCodeMap={effectiveVariableCodeMap}
        onSave={updateEntry}
        onSuccess={handleRefresh}
      />

      <DeleteConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Eliminar despacho"
        onConfirm={handleDeleteConfirm}
        isSubmitting={deleteSubmitting}
      />

      <GuideDetailDrawer
        open={guideDrawerOpen}
        onOpenChange={setGuideDrawerOpen}
        guideNumber={selectedGuide}
        entries={clientFilteredEntries}
        variableMap={guideVariableMap}
        productMap={effectiveProductMap}
        projectMap={projectMap}
      />
    </div>
  );
}
