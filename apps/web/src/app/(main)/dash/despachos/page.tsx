"use client";

import { DataTable } from "@/components/DataTable";
import { callFunction } from "@/lib/firebase/functions";
import { formatCLP } from "@/lib/format";
import { useDispatchStore } from "@/stores/dispatch-store";
import { useProjectStore } from "@/stores/project-store";
import type { DispatchEntry, Product, Variable } from "@premade/types";
import { Badge } from "@premade/ui/components/badge";
import { Button } from "@premade/ui/components/button";
import { Card, CardContent } from "@premade/ui/components/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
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
import { Skeleton } from "@premade/ui/components/skeleton";
import { IconDots, IconTruck } from "@tabler/icons-react";
import type { ColumnDef } from "@tanstack/react-table";
import { format, isAfter, parseISO, startOfWeek } from "date-fns";
import { es } from "date-fns/locale";
import { Loader2 } from "lucide-react";
import { useMockData } from "@/stores/mock-store";
import { useCallback, useEffect, useMemo, useState } from "react";
import { DespachoDrawer } from "./_components/DespachoDrawer";

export default function DespachosPage() {
  const { entries, loading, fetchEntries, updateEntry, deleteEntry } = useDispatchStore();
  const { projects, fetchProjects } = useProjectStore();
  const { hasMock, mockData } = useMockData();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [projectFilter, setProjectFilter] = useState<string>("all");

  // Edit state
  const [editEntry, setEditEntry] = useState<DispatchEntry | null>(null);
  const [editQty, setEditQty] = useState("");
  const [editDest, setEditDest] = useState("");
  const [editGuide, setEditGuide] = useState("");
  const [editSubmitting, setEditSubmitting] = useState(false);

  // Delete state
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

  // Effective data (merge mock when switch is on)
  const effectiveEntries = useMemo(
    () => (hasMock && mockData ? [...entries, ...mockData.dispEntries] : entries),
    [entries, hasMock, mockData],
  );
  const effectiveProjects = useMemo(
    () => (hasMock && mockData ? [...projects, ...mockData.projects] : projects),
    [projects, hasMock, mockData],
  );

  const projectMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const p of effectiveProjects) map[p.id] = p.name;
    return map;
  }, [effectiveProjects]);

  // Build product/variable name maps from entries
  const [productMap2, setProductMap2] = useState<Record<string, string>>({});
  const [variableMap, setVariableMap] = useState<Record<string, string>>({});
  const [variablePriceMap, setVariablePriceMap] = useState<Record<string, number>>({});

  const loadProductVariableMaps = useCallback(async () => {
    const projectIds = [...new Set(entries.map((e) => e.projectId))];
    const pMap: Record<string, string> = {};
    const vMap: Record<string, string> = {};
    const vpMap: Record<string, number> = {};
    try {
      const productResults = await Promise.all(
        projectIds.map((pid) =>
          callFunction<Product[]>("getProductsByProjectFn", { projectId: pid }).then((r) => ({
            projectId: pid,
            products: r.data ?? [],
          })),
        ),
      );
      const varRequests: Array<{ projectId: string; productId: string }> = [];
      for (const { projectId, products } of productResults) {
        for (const p of products) {
          pMap[p.id] = p.name;
          varRequests.push({ projectId, productId: p.id });
        }
      }
      const varResults = await Promise.all(
        varRequests.map((req) =>
          callFunction<Variable[]>("getVariablesByProductFn", req).then((r) => r.data ?? []),
        ),
      );
      for (const vars of varResults) {
        for (const v of vars) {
          vMap[v.id] = v.name;
          vpMap[v.id] = v.price ?? v.unitCost ?? 0;
        }
      }
    } catch {
      /* silent */
    }
    setProductMap2(pMap);
    setVariableMap(vMap);
    setVariablePriceMap(vpMap);
  }, [entries]);

  useEffect(() => {
    if (entries.length > 0) loadProductVariableMaps();
  }, [entries.length, loadProductVariableMaps]);

  // Merge mock product/variable names into maps
  const effectiveProductMap = useMemo(() => {
    const base = { ...productMap2 };
    if (hasMock && mockData) {
      for (const [, products] of mockData.productsByProject) {
        for (const p of products) base[p.id] = p.name;
      }
    }
    return base;
  }, [productMap2, hasMock, mockData]);

  const effectiveVariableMap = useMemo(() => {
    const base = { ...variableMap };
    if (hasMock && mockData) {
      for (const v of mockData.allVariables) base[v.id] = v.name;
    }
    return base;
  }, [variableMap, hasMock, mockData]);

  const effectiveVariablePriceMap = useMemo(() => {
    const base = { ...variablePriceMap };
    if (hasMock && mockData) {
      for (const v of mockData.allVariables) base[v.id] = v.price ?? v.unitCost ?? 0;
    }
    return base;
  }, [variablePriceMap, hasMock, mockData]);

  const today = format(new Date(), "yyyy-MM-dd");
  const weekStart = startOfWeek(new Date(), { weekStartsOn: 1 });

  const kpis = useMemo(() => {
    let todayTotal = 0;
    let weekTotal = 0;
    let allTotal = 0;
    let invoicedAmount = 0;
    let pendingAmount = 0;

    for (const entry of effectiveEntries) {
      allTotal += entry.quantity;
      if (entry.date === today) todayTotal += entry.quantity;
      try {
        const entryDate = parseISO(entry.date);
        if (isAfter(entryDate, weekStart) || entry.date === format(weekStart, "yyyy-MM-dd")) {
          weekTotal += entry.quantity;
        }
      } catch {
        /* skip */
      }
      const price = effectiveVariablePriceMap[entry.variableId] ?? 0;
      const amount = entry.quantity * price;
      if (entry.invoiced) {
        invoicedAmount += amount;
      } else {
        pendingAmount += amount;
      }
    }

    return { todayTotal, weekTotal, allTotal, totalEntries: effectiveEntries.length, invoicedAmount, pendingAmount };
  }, [effectiveEntries, today, weekStart, effectiveVariablePriceMap]);

  const columns = useMemo<ColumnDef<DispatchEntry, unknown>[]>(
    () => [
      {
        accessorKey: "date",
        header: "Fecha",
        cell: ({ row }) => {
          try {
            return format(parseISO(row.original.date), "dd/MM/yyyy", { locale: es });
          } catch {
            return row.original.date;
          }
        },
      },
      {
        accessorKey: "projectId",
        header: "Proyecto",
        cell: ({ row }) => projectMap[row.original.projectId] ?? row.original.projectId,
      },
      {
        accessorKey: "productId",
        header: "Producto",
        cell: ({ row }) => (
          <span className="text-gray-600">{effectiveProductMap[row.original.productId] ?? "—"}</span>
        ),
      },
      {
        accessorKey: "variableId",
        header: "Variable",
        cell: ({ row }) => (
          <span className="text-gray-600">{effectiveVariableMap[row.original.variableId] ?? "—"}</span>
        ),
      },
      {
        accessorKey: "destination",
        header: "Destino",
        cell: ({ row }) => (
          <span className={row.original.destination ? "font-semibold" : "text-gray-400"}>
            {row.original.destination || "—"}
          </span>
        ),
      },
      {
        accessorKey: "quantity",
        header: "Cantidad",
        cell: ({ row }) => row.original.quantity,
      },
      {
        accessorKey: "guideNumber",
        header: "N° Guía",
        cell: ({ row }) => <span className="text-gray-600">{row.original.guideNumber || "—"}</span>,
      },
      {
        accessorKey: "invoiced",
        header: "Facturado",
        cell: ({ row }) =>
          row.original.invoiced ? (
            <Badge className="bg-green-50 text-green-700 border-green-200">Sí</Badge>
          ) : (
            <span className="text-gray-400">No</span>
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
                    aria-label="Acciones de despacho"
                    className="size-7 cursor-pointer opacity-0 group-hover:opacity-100 transition-opacity"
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
                  <DropdownMenuItem
                    className="cursor-pointer"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleToggleInvoiced(entry);
                    }}
                  >
                    {entry.invoiced ? "Desmarcar facturado" : "Marcar como facturado"}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    className="cursor-pointer text-red-600 focus:text-red-600"
                    onClick={(e) => {
                      e.stopPropagation();
                      setDeleteTarget(entry);
                    }}
                  >
                    🗑 Eliminar
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          );
        },
        enableSorting: false,
      },
    ],
    [projectMap, effectiveProductMap, effectiveVariableMap]
  );

  function handleDrawerSuccess() {
    const filters: Record<string, string> = {};
    if (projectFilter && projectFilter !== "all") filters.projectId = projectFilter;
    fetchEntries(filters);
  }

  async function handleToggleInvoiced(entry: DispatchEntry) {
    await updateEntry(entry.id, { invoiced: !entry.invoiced });
    handleDrawerSuccess();
  }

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
      handleDrawerSuccess();
    }
  }

  async function handleDeleteConfirm() {
    if (!deleteTarget) return;
    setDeleteSubmitting(true);
    const success = await deleteEntry(deleteTarget.id);
    setDeleteSubmitting(false);
    if (success) {
      setDeleteTarget(null);
      handleDrawerSuccess();
    }
  }

  if (loading && entries.length === 0) {
    return (
      <div>
        <div className="flex items-center justify-between mb-6">
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-9 w-36" />
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          {Array.from({ length: 4 }).map((_, i) => (
            <Card key={`sk-${i}`}>
              <CardContent className="pt-4 space-y-2">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-8 w-16" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Despachos</h1>
        <Button onClick={() => setDrawerOpen(true)} className="cursor-pointer">
          + Registrar despacho
        </Button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-6">
        <Card>
          <CardContent className="pt-4">
            <p className="text-sm text-gray-500 font-semibold">Total despachado</p>
            <span className="text-2xl font-semibold">{kpis.allTotal}</span>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="text-sm text-gray-500 font-semibold">Facturado</p>
            <span className="text-2xl font-semibold text-green-700">{formatCLP(kpis.invoicedAmount)}</span>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="text-sm text-gray-500 font-semibold">Pendiente de facturar</p>
            <span className="text-2xl font-semibold text-amber-700">{formatCLP(kpis.pendingAmount)}</span>
          </CardContent>
        </Card>
      </div>

      <DataTable
        columns={columns}
        data={effectiveEntries}
        showPeriodFilter
        defaultSorting={[{ id: "date", desc: true }]}
        csvExport={{
          filename: "despachos",
          headers: ["Fecha", "Proyecto", "Destino", "Cantidad", "N° Guía", "Facturado"],
          rowMapper: (row) => {
            const r = row as DispatchEntry;
            return [
              r.date,
              projectMap[r.projectId] ?? r.projectId,
              r.destination ?? "",
              String(r.quantity),
              r.guideNumber ?? "",
              r.invoiced ? "Sí" : "No",
            ];
          },
        }}
        emptyIcon={<IconTruck className="size-8 text-gray-400" />}
        emptyTitle="Sin despachos registrados"
        emptyDescription="Registra el primer despacho para comenzar a ver datos"
        emptyAction={
          <Button onClick={() => setDrawerOpen(true)} className="cursor-pointer">
            Registrar despacho
          </Button>
        }
        toolbar={
          <Select value={projectFilter} onValueChange={setProjectFilter}>
            <SelectTrigger variant="gris" className="w-[14rem]">
              <SelectValue placeholder="Todos los proyectos" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos los proyectos</SelectItem>
              {effectiveProjects.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
      />

      <DespachoDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        onSuccess={handleDrawerSuccess}
      />

      {/* Edit Dialog */}
      <Dialog open={!!editEntry} onOpenChange={(o) => !o && setEditEntry(null)}>
        <DialogContent className="max-w-[24rem]">
          <DialogHeader>
            <DialogTitle className="text-lg font-semibold">Editar despacho</DialogTitle>
            <DialogDescription className="text-sm text-gray-500">
              Modifica los datos de este despacho
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600">Cantidad</Label>
              <Input
                variant="gris"
                type="number"
                min={1}
                value={editQty}
                onChange={(e) => setEditQty(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600">Destino</Label>
              <Input
                variant="gris"
                placeholder="Destino"
                value={editDest}
                onChange={(e) => setEditDest(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600">N° Guía</Label>
              <Input
                variant="gris"
                placeholder="N° guía"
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

      {/* Delete Confirmation */}
      <Dialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <DialogContent className="max-w-[24rem]">
          <DialogHeader>
            <DialogTitle className="text-lg font-semibold">Eliminar despacho</DialogTitle>
            <DialogDescription className="text-sm text-gray-500">
              ¿Estás seguro? Esta acción no se puede deshacer.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleteTarget(null)}
              className="cursor-pointer"
            >
              Cancelar
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteConfirm}
              disabled={deleteSubmitting}
              className="cursor-pointer"
            >
              {deleteSubmitting ? <Loader2 className="size-4 animate-spin" /> : "Eliminar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
