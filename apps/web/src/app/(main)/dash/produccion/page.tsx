"use client";

import { DataTable } from "@/components/DataTable";
import { DeleteConfirmDialog } from "@/components/DeleteConfirmDialog";
import { EntryWizardDialog } from "@/components/EntryWizardDialog";
import type { FilterDef } from "@/components/FilterDropdown";
import { KpiCard } from "@/components/KpiCard";
import { PageSkeleton } from "@/components/PageSkeleton";
import { formatDateShort } from "@/lib/format";
import { useProductVariableMaps } from "@/lib/hooks/useProductVariableMaps";
import { useCrewStore } from "@/stores/crew-store";
import { useMockData } from "@/stores/mock-store";
import { useProductionStore } from "@/stores/production-store";
import { useProjectStore } from "@/stores/project-store";
import { useWorkTypeStore } from "@/stores/work-type-store";
import type { ProductionEntry } from "@premade/types";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@premade/ui/components/select";
import { TooltipProvider } from "@premade/ui/components/tooltip";
import { IconDots, IconHammer } from "@tabler/icons-react";
import type { ColumnDef } from "@tanstack/react-table";
import { format, isAfter, parseISO, startOfWeek } from "date-fns";
import { Loader2 } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";

export default function ProduccionPage() {
  const { entries, loading, fetchEntries, updateEntry, deleteEntry } = useProductionStore();
  const { projects, fetchProjects } = useProjectStore();
  const { crews, fetchCrews } = useCrewStore();
  const { workTypes, fetchWorkTypes } = useWorkTypeStore();
  const { hasMock, mockData } = useMockData();
  const searchParams = useSearchParams();

  const [wizardOpen, setWizardOpen] = useState(false);
  const [projectFilter, setProjectFilter] = useState<string>("all");
  const [productFilter, setProductFilter] = useState<string>("all");
  const [variableFilter, setVariableFilter] = useState<string>("all");
  const [workTypeFilter, setWorkTypeFilter] = useState<string>("all");
  const [crewFilter, setCrewFilter] = useState<string>(searchParams.get("crew") ?? "all");

  const [editEntry, setEditEntry] = useState<ProductionEntry | null>(null);
  const [editQty, setEditQty] = useState("");
  const [editWorkTypeId, setEditWorkTypeId] = useState("");
  const [editCrewId, setEditCrewId] = useState("");
  const [editNotes, setEditNotes] = useState("");
  const [editSubmitting, setEditSubmitting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<ProductionEntry | null>(null);
  const [deleteSubmitting, setDeleteSubmitting] = useState(false);

  useEffect(() => {
    fetchProjects();
    fetchCrews();
    fetchWorkTypes();
  }, [fetchProjects, fetchCrews, fetchWorkTypes]);

  const workTypeMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const wt of workTypes) map[wt.id] = wt.name;
    return map;
  }, [workTypes]);

  useEffect(() => {
    const filters: Record<string, string> = {};
    if (projectFilter && projectFilter !== "all") filters.projectId = projectFilter;
    fetchEntries(filters);
  }, [projectFilter, fetchEntries]);

  // ── Shared hook for product/variable name maps ──
  const entryProjectIds = useMemo(() => entries.map((e) => e.projectId), [entries]);
  const { productMap: hookProductMap, variableMap: hookVariableMap } =
    useProductVariableMaps(entryProjectIds);

  // ── Effective data (merge mock) ──
  const effectiveEntries = useMemo(
    () => (hasMock && mockData ? [...entries, ...mockData.prodEntries] : entries),
    [entries, hasMock, mockData]
  );
  const effectiveProjects = useMemo(
    () => (hasMock && mockData ? [...projects, ...mockData.projects] : projects),
    [projects, hasMock, mockData]
  );
  const effectiveCrews = useMemo(
    () => (hasMock && mockData ? [...crews, ...mockData.crews] : crews),
    [crews, hasMock, mockData]
  );

  const projectMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const p of effectiveProjects) map[p.id] = p.name;
    return map;
  }, [effectiveProjects]);

  const crewMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const c of effectiveCrews) map[c.id] = c.name;
    return map;
  }, [effectiveCrews]);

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
    setWorkTypeFilter("all");
  }

  function handleProductFilterChange(value: string) {
    setProductFilter(value);
    setVariableFilter("all");
    setWorkTypeFilter("all");
  }

  function handleVariableFilterChange(value: string) {
    setVariableFilter(value);
    setWorkTypeFilter("all");
  }

  // ── 3-level tree: Product → Variable → WorkType ──
  const typologyTreeOptions = useMemo(() => {
    const prodToVars: Record<string, Set<string>> = {};
    const pvToWt: Record<string, Set<string>> = {};

    for (const e of effectiveEntries) {
      if (projectFilter !== "all" && e.projectId !== projectFilter) continue;
      if (crewFilter !== "all" && e.crewId !== crewFilter) continue;

      if (!prodToVars[e.productId]) prodToVars[e.productId] = new Set();
      prodToVars[e.productId]!.add(e.variableId);

      const pvKey = `${e.productId}:${e.variableId}`;
      if (!pvToWt[pvKey]) pvToWt[pvKey] = new Set();
      pvToWt[pvKey]!.add(e.workTypeId);
    }

    return Object.entries(prodToVars)
      .map(([prodId, varIds]) => ({
        id: prodId,
        label: effectiveProductMap[prodId] ?? prodId,
        children: {
          filterKey: "variable",
          options: [...varIds]
            .map((varId) => ({
              id: varId,
              label: effectiveVariableMap[varId] ?? varId,
              children: {
                filterKey: "workType",
                options: [...(pvToWt[`${prodId}:${varId}`] ?? [])]
                  .map((wtId) => ({ id: wtId, label: workTypeMap[wtId] ?? wtId }))
                  .sort((a, b) => a.label.localeCompare(b.label)),
              },
            }))
            .sort((a, b) => a.label.localeCompare(b.label)),
        },
      }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [
    effectiveEntries,
    projectFilter,
    crewFilter,
    effectiveProductMap,
    effectiveVariableMap,
    workTypeMap,
  ]);

  // Options for hidden filters (used only for tag display)
  const allVariableOptions = useMemo(() => {
    const ids = new Set<string>();
    for (const e of effectiveEntries) ids.add(e.variableId);
    return [...ids]
      .map((id) => ({ id, label: effectiveVariableMap[id] ?? id }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [effectiveEntries, effectiveVariableMap]);

  const allWorkTypeOptions = useMemo(() => {
    const ids = new Set<string>();
    for (const e of effectiveEntries) ids.add(e.workTypeId);
    return [...ids]
      .map((id) => ({ id, label: workTypeMap[id] ?? id }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [effectiveEntries, workTypeMap]);

  const crewOptions = useMemo(
    () =>
      effectiveCrews
        .map((c) => ({ id: c.id, label: c.name }))
        .sort((a, b) => a.label.localeCompare(b.label)),
    [effectiveCrews]
  );

  const clientFilteredEntries = useMemo(
    () =>
      effectiveEntries.filter((e) => {
        if (productFilter !== "all" && e.productId !== productFilter) return false;
        if (variableFilter !== "all" && e.variableId !== variableFilter) return false;
        if (workTypeFilter !== "all" && e.workTypeId !== workTypeFilter) return false;
        if (crewFilter !== "all" && e.crewId !== crewFilter) return false;
        return true;
      }),
    [effectiveEntries, productFilter, variableFilter, workTypeFilter, crewFilter]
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
    return { todayTotal, weekTotal, allTotal, totalEntries: clientFilteredEntries.length };
  }, [clientFilteredEntries, today, weekStart]);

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
        cell: ({ row }) => (
          <span className="text-gray-600">
            {effectiveVariableMap[row.original.variableId] ?? "—"}
          </span>
        ),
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
                      setEditEntry(entry);
                      setEditQty(String(entry.quantity));
                      setEditWorkTypeId(entry.workTypeId ?? "");
                      setEditCrewId(entry.crewId ?? "");
                      setEditNotes(entry.notes ?? "");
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
    [projectMap, crewMap, effectiveProductMap, effectiveVariableMap, workTypeMap]
  );

  const searchFilterFn = useCallback(
    (row: { original: ProductionEntry }, _columnId: string, filterValue: string) => {
      const q = filterValue.toLowerCase();
      const e = row.original;
      return [
        e.date,
        projectMap[e.projectId] ?? e.projectId,
        crewMap[e.crewId] ?? e.crewId,
        effectiveProductMap[e.productId] ?? e.productId,
        effectiveVariableMap[e.variableId] ?? e.variableId,
        workTypeMap[e.workTypeId] ?? "",
        String(e.quantity),
      ].some((f) => f.toLowerCase().includes(q));
    },
    [projectMap, crewMap, effectiveProductMap, effectiveVariableMap, workTypeMap]
  );

  async function handleEditSave() {
    if (!editEntry) return;
    const qty = Number.parseInt(editQty, 10);
    if (Number.isNaN(qty) || qty <= 0) return;
    setEditSubmitting(true);
    const updates: { quantity: number; workTypeId?: string; crewId?: string; notes?: string } = {
      quantity: qty,
      notes: editNotes,
    };
    if (editWorkTypeId && editWorkTypeId !== editEntry.workTypeId)
      updates.workTypeId = editWorkTypeId;
    if (editCrewId && editCrewId !== editEntry.crewId) updates.crewId = editCrewId;
    const success = await updateEntry(editEntry.id, updates);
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

  if (loading && entries.length === 0) return <PageSkeleton showTitle showAction kpiCount={4} />;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-3xl font-bold tracking-tight">Producción</h1>
        <Button onClick={() => setWizardOpen(true)} className="cursor-pointer">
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
        emptyIcon={<IconHammer className="size-8 text-gray-400" />}
        emptyTitle="Sin registros de producción"
        emptyDescription="Registra la primera producción para comenzar"
        emptyAction={
          <Button onClick={() => setWizardOpen(true)} className="cursor-pointer">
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

      <EntryWizardDialog
        open={wizardOpen}
        onOpenChange={setWizardOpen}
        defaultEntryType="produccion"
        onSuccess={handleRefresh}
      />

      <Dialog open={!!editEntry} onOpenChange={(o) => !o && setEditEntry(null)}>
        <DialogContent className="max-w-[24rem]">
          <DialogHeader>
            <DialogTitle className="text-lg font-medium">Editar producción</DialogTitle>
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
              <Label className="text-xs font-medium text-gray-600">Tipo de trabajo</Label>
              <Select value={editWorkTypeId} onValueChange={setEditWorkTypeId}>
                <SelectTrigger variant="gris">
                  <SelectValue placeholder="Tipo de trabajo" />
                </SelectTrigger>
                <SelectContent>
                  {workTypes.map((wt) => (
                    <SelectItem key={wt.id} value={wt.id}>
                      {wt.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-gray-600">Cuadrilla</Label>
              <Select value={editCrewId} onValueChange={setEditCrewId}>
                <SelectTrigger variant="gris">
                  <SelectValue placeholder="Cuadrilla" />
                </SelectTrigger>
                <SelectContent>
                  {crews.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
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
              <Label className="text-xs font-medium text-gray-600">Notas</Label>
              <Input
                variant="gris"
                placeholder="Notas opcionales"
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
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
        title="Eliminar registro"
        onConfirm={handleDeleteConfirm}
        isSubmitting={deleteSubmitting}
      />
    </div>
  );
}
