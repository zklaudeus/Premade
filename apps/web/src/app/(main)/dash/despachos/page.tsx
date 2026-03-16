"use client";

import { DataTable } from "@/components/DataTable";
import { DeleteConfirmDialog } from "@/components/DeleteConfirmDialog";
import { EntryWizardDialog } from "@/components/EntryWizardDialog";
import type { FilterDef } from "@/components/FilterDropdown";
import { KpiCard } from "@/components/KpiCard";
import { PageSkeleton } from "@/components/PageSkeleton";
import { formatDateShort } from "@/lib/format";
import { useProductVariableMaps } from "@/lib/hooks/useProductVariableMaps";
import { useDispatchStore } from "@/stores/dispatch-store";
import { useMockData } from "@/stores/mock-store";
import { useProjectStore } from "@/stores/project-store";
import type { DispatchEntry } from "@premade/types";
import { Badge } from "@premade/ui/components/badge";
import { Button } from "@premade/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@premade/ui/components/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@premade/ui/components/dropdown-menu";
import { Input } from "@premade/ui/components/input";
import { Label } from "@premade/ui/components/label";
import { TooltipProvider } from "@premade/ui/components/tooltip";
import { IconDots, IconTruck } from "@tabler/icons-react";
import type { ColumnDef } from "@tanstack/react-table";
import { format, isAfter, parseISO, startOfWeek } from "date-fns";
import { Loader2 } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";

export default function DespachosPage() {
  const { entries, loading, fetchEntries, updateEntry, deleteEntry } = useDispatchStore();
  const { projects, fetchProjects } = useProjectStore();
  const { hasMock, mockData } = useMockData();
  const searchParams = useSearchParams();
  const router = useRouter();

  const guidesParam = searchParams.get("guides");
  const guideFilter = useMemo(
    () =>
      guidesParam ? new Set(guidesParam.split(",").map((g) => decodeURIComponent(g.trim()))) : null,
    [guidesParam]
  );

  const [wizardOpen, setWizardOpen] = useState(false);
  const [projectFilter, setProjectFilter] = useState<string>("all");
  const [productFilter, setProductFilter] = useState<string>("all");
  const [variableFilter, setVariableFilter] = useState<string>("all");

  const [editEntry, setEditEntry] = useState<DispatchEntry | null>(null);
  const [editQty, setEditQty] = useState("");
  const [editDest, setEditDest] = useState("");
  const [editGuide, setEditGuide] = useState("");
  const [editSubmitting, setEditSubmitting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<DispatchEntry | null>(null);
  const [deleteSubmitting, setDeleteSubmitting] = useState(false);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  useEffect(() => {
    const filters: Record<string, string> = {};
    if (projectFilter && projectFilter !== "all") filters.projectId = projectFilter;
    fetchEntries(filters);
  }, [projectFilter, fetchEntries]);

  // ── Shared hook ──
  const entryProjectIds = useMemo(() => entries.map((e) => e.projectId), [entries]);
  const { productMap: hookProductMap, variableMap: hookVariableMap } =
    useProductVariableMaps(entryProjectIds);

  // ── Effective data ──
  const effectiveEntries = useMemo(
    () => (hasMock && mockData ? [...entries, ...mockData.dispEntries] : entries),
    [entries, hasMock, mockData]
  );
  const effectiveProjects = useMemo(
    () => (hasMock && mockData ? [...projects, ...mockData.projects] : projects),
    [projects, hasMock, mockData]
  );

  const projectMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const p of effectiveProjects) map[p.id] = p.name;
    return map;
  }, [effectiveProjects]);

  const effectiveProductMap = useMemo(() => {
    const base = { ...hookProductMap };
    if (hasMock && mockData) {
      for (const [, products] of mockData.productsByProject) {
        for (const p of products) base[p.id] = p.name;
      }
    }
    return base;
  }, [hookProductMap, hasMock, mockData]);

  const effectiveVariableMap = useMemo(() => {
    const base = { ...hookVariableMap };
    if (hasMock && mockData) {
      for (const v of mockData.allVariables) base[v.id] = v.name;
    }
    return base;
  }, [hookVariableMap, hasMock, mockData]);

  // ── Cascading filters ──
  function handleProjectFilterChange(value: string) {
    setProjectFilter(value);
    setProductFilter("all");
    setVariableFilter("all");
  }

  function handleProductFilterChange(value: string) {
    setProductFilter(value);
    setVariableFilter("all");
  }

  const productOptions = useMemo(() => {
    const ids = new Set<string>();
    for (const e of effectiveEntries) {
      if (projectFilter !== "all" && e.projectId !== projectFilter) continue;
      ids.add(e.productId);
    }
    return [...ids]
      .map((id) => ({ id, label: effectiveProductMap[id] ?? id }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [effectiveEntries, projectFilter, effectiveProductMap]);

  const variableOptions = useMemo(() => {
    const ids = new Set<string>();
    for (const e of effectiveEntries) {
      if (projectFilter !== "all" && e.projectId !== projectFilter) continue;
      if (productFilter !== "all" && e.productId !== productFilter) continue;
      ids.add(e.variableId);
    }
    return [...ids]
      .map((id) => ({ id, label: effectiveVariableMap[id] ?? id }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [effectiveEntries, projectFilter, productFilter, effectiveVariableMap]);

  const clientFilteredEntries = useMemo(
    () =>
      effectiveEntries.filter((e) => {
        if (guideFilter && (!e.guideNumber || !guideFilter.has(e.guideNumber))) return false;
        if (productFilter !== "all" && e.productId !== productFilter) return false;
        if (variableFilter !== "all" && e.variableId !== variableFilter) return false;
        return true;
      }),
    [effectiveEntries, productFilter, variableFilter, guideFilter]
  );

  const today = format(new Date(), "yyyy-MM-dd");
  const weekStart = startOfWeek(new Date(), { weekStartsOn: 1 });

  const kpis = useMemo(() => {
    let todayTotal = 0;
    let weekTotal = 0;
    let allTotal = 0;
    for (const entry of clientFilteredEntries) {
      allTotal += entry.quantity;
      if (entry.date === today) todayTotal += entry.quantity;
      try {
        const d = parseISO(entry.date);
        if (isAfter(d, weekStart) || entry.date === format(weekStart, "yyyy-MM-dd"))
          weekTotal += entry.quantity;
      } catch {
        /* skip */
      }
    }
    return { todayTotal, weekTotal, allTotal };
  }, [clientFilteredEntries, today, weekStart]);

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
        cell: ({ row }) => (
          <span className="text-gray-600">
            {effectiveVariableMap[row.original.variableId] ?? "—"}
          </span>
        ),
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
                      setEditQty(String(entry.quantity));
                      setEditDest(entry.destination ?? "");
                      setEditGuide(entry.guideNumber ?? "");
                    }}
                  >
                    Editar
                  </DropdownMenuItem>
                  {!entry.invoiced && (
                    <DropdownMenuItem
                      className="cursor-pointer"
                      onClick={(e) => {
                        e.stopPropagation();
                        updateEntry(entry.id, { invoiced: true });
                      }}
                    >
                      Marcar facturado
                    </DropdownMenuItem>
                  )}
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
    [projectMap, effectiveProductMap, effectiveVariableMap, updateEntry]
  );

  const searchFilterFn = useCallback(
    (row: { original: DispatchEntry }, _columnId: string, filterValue: string) => {
      const q = filterValue.toLowerCase();
      const e = row.original;
      return [
        e.date,
        projectMap[e.projectId] ?? e.projectId,
        effectiveProductMap[e.productId] ?? e.productId,
        effectiveVariableMap[e.variableId] ?? e.variableId,
        String(e.quantity),
        e.destination ?? "",
        e.guideNumber ?? "",
      ].some((f) => f.toLowerCase().includes(q));
    },
    [projectMap, effectiveProductMap, effectiveVariableMap]
  );

  async function handleEditSave() {
    if (!editEntry) return;
    const qty = Number.parseInt(editQty, 10);
    if (Number.isNaN(qty) || qty <= 0) return;
    setEditSubmitting(true);
    const success = await updateEntry(editEntry.id, {
      quantity: qty,
      destination: editDest,
      guideNumber: editGuide,
    });
    setEditSubmitting(false);
    if (success) {
      setEditEntry(null);
      handleRefresh();
    }
  }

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

  function handleRefresh() {
    const filters: Record<string, string> = {};
    if (projectFilter && projectFilter !== "all") filters.projectId = projectFilter;
    fetchEntries(filters);
  }

  if (loading && entries.length === 0) return <PageSkeleton showTitle showAction kpiCount={3} />;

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

      <Dialog open={!!editEntry} onOpenChange={(o) => !o && setEditEntry(null)}>
        <DialogContent className="max-w-[24rem]">
          <DialogHeader>
            <DialogTitle className="text-lg font-medium">Editar despacho</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {editEntry && (
              <div className="bg-gris rounded-xl px-3 py-2">
                <p className="text-xs font-medium text-gray-500">
                  {effectiveProductMap[editEntry.productId] ?? "—"} /{" "}
                  {effectiveVariableMap[editEntry.variableId] ?? "—"}
                </p>
                <p className="text-xs text-gray-400">{formatDateShort(editEntry.date)}</p>
              </div>
            )}
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-gray-600">Cantidad</Label>
              <Input
                variant="gris"
                type="number"
                min={1}
                value={editQty}
                onChange={(e) => setEditQty(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-gray-600">Destino</Label>
              <Input
                variant="gris"
                placeholder="Destino"
                value={editDest}
                onChange={(e) => setEditDest(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-gray-600">N° Guía</Label>
              <Input
                variant="gris"
                placeholder="N° Guía"
                value={editGuide}
                onChange={(e) => setEditGuide(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditEntry(null)} className="cursor-pointer">
              Cancelar
            </Button>
            <Button onClick={handleEditSave} disabled={editSubmitting} className="cursor-pointer">
              {editSubmitting ? <Loader2 className="size-4 animate-spin" /> : "Guardar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <DeleteConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Eliminar despacho"
        onConfirm={handleDeleteConfirm}
        isSubmitting={deleteSubmitting}
      />
    </div>
  );
}
