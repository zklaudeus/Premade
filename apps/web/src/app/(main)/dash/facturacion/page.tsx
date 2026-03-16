"use client";

import { DataTable } from "@/components/DataTable";
import { DeleteConfirmDialog } from "@/components/DeleteConfirmDialog";
import type { FilterDef } from "@/components/FilterDropdown";
import { KpiCard } from "@/components/KpiCard";
import { PageSkeleton } from "@/components/PageSkeleton";
import { callFunction } from "@/lib/firebase/functions";
import { formatCLP, formatDateShort } from "@/lib/format";
import { useDispatchStore } from "@/stores/dispatch-store";
import { useInvoiceStore } from "@/stores/invoice-store";
import { useProjectStore } from "@/stores/project-store";
import type { DispatchEntry, Invoice, InvoiceStatus, Product, Variable } from "@premade/types";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@premade/ui/components/table";
import { TooltipProvider } from "@premade/ui/components/tooltip";
import { IconDots, IconFileInvoice, IconPlus } from "@tabler/icons-react";
import type { ColumnDef } from "@tanstack/react-table";
import { format } from "date-fns";
import { Loader2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

const STATUS_CONFIG: Record<InvoiceStatus, { label: string; className: string }> = {
  draft: { label: "Borrador", className: "bg-gray-50 text-gray-700 border-gray-200" },
  sent: { label: "Enviada", className: "bg-blue-50 text-blue-700 border-blue-200" },
  paid: { label: "Pagada", className: "bg-green-50 text-green-700 border-green-200" },
};

export default function FacturacionPage() {
  const { invoices, loading, fetchInvoices, createInvoice, updateStatus, deleteInvoice } =
    useInvoiceStore();
  const { projects, fetchProjects } = useProjectStore();
  const { entries: dispatchEntries, fetchEntries: fetchDispatch } = useDispatchStore();

  const [projectFilter, setProjectFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [createOpen, setCreateOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Invoice | null>(null);
  const [deleteSubmitting, setDeleteSubmitting] = useState(false);
  const [formNumber, setFormNumber] = useState("");
  const [selectedGuides, setSelectedGuides] = useState<Set<string>>(new Set());
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [variableMap, setVariableMap] = useState<Record<string, { name: string; price: number }>>(
    {}
  );

  useEffect(() => {
    fetchProjects();
    fetchInvoices();
    fetchDispatch();
  }, [fetchProjects, fetchInvoices, fetchDispatch]);

  const projectMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const p of projects) map[p.id] = p.name;
    return map;
  }, [projects]);

  const loadVariableData = useCallback(async () => {
    const projectIds = [...new Set(dispatchEntries.map((e) => e.projectId))];
    const vMap: Record<string, { name: string; price: number }> = {};
    try {
      const productResults = await Promise.all(
        projectIds.map((pid) =>
          callFunction<Product[]>("getProductsByProjectFn", { projectId: pid }).then((r) => ({
            projectId: pid,
            products: r.data ?? [],
          }))
        )
      );
      const varRequests: Array<{ projectId: string; productId: string }> = [];
      for (const { projectId, products } of productResults) {
        for (const p of products) varRequests.push({ projectId, productId: p.id });
      }
      const varResults = await Promise.all(
        varRequests.map((req) =>
          callFunction<Variable[]>("getVariablesByProductFn", req).then((r) => r.data ?? [])
        )
      );
      for (const vars of varResults) {
        for (const v of vars) vMap[v.id] = { name: v.name, price: v.price ?? 0 };
      }
    } catch (err) {
      console.error("[facturacion] loadVariableData:", err);
      toast.error("Error al cargar datos de variables");
    }
    setVariableMap(vMap);
  }, [dispatchEntries]);

  useEffect(() => {
    if (dispatchEntries.length > 0) loadVariableData();
  }, [dispatchEntries.length, loadVariableData]);

  // ── Uninvoiced guides ──
  const uninvoicedEntries = useMemo(
    () => dispatchEntries.filter((e) => !e.invoiced && e.guideNumber),
    [dispatchEntries]
  );

  const groupedByGuide = useMemo(() => {
    const map = new Map<string, DispatchEntry[]>();
    for (const e of uninvoicedEntries) {
      const key = e.guideNumber ?? e.id;
      const arr = map.get(key) ?? [];
      arr.push(e);
      map.set(key, arr);
    }
    return map;
  }, [uninvoicedEntries]);

  const selectedTotal = useMemo(() => {
    let total = 0;
    for (const [guide, entries] of groupedByGuide) {
      if (!selectedGuides.has(guide)) continue;
      for (const e of entries) total += e.quantity * (variableMap[e.variableId]?.price ?? 0);
    }
    return total;
  }, [selectedGuides, groupedByGuide, variableMap]);

  function toggleGuide(guide: string) {
    setSelectedGuides((prev) => {
      const next = new Set(prev);
      if (next.has(guide)) next.delete(guide);
      else next.add(guide);
      return next;
    });
  }

  function toggleAll() {
    if (selectedGuides.size === groupedByGuide.size) setSelectedGuides(new Set());
    else setSelectedGuides(new Set(groupedByGuide.keys()));
  }

  // ── CRUD ──
  async function handleCreate() {
    if (selectedGuides.size === 0) return toast.error("Selecciona al menos una guía");
    if (!formNumber.trim()) return toast.error("Ingresa el N° de factura");
    setIsSubmitting(true);

    const entryIds: string[] = [];
    let derivedProjectId = "";
    for (const [guide, entries] of groupedByGuide) {
      if (!selectedGuides.has(guide)) continue;
      for (const e of entries) {
        entryIds.push(e.id);
        if (!derivedProjectId) derivedProjectId = e.projectId;
      }
    }
    const proj = projects.find((p) => p.id === derivedProjectId);
    const success = await createInvoice({
      projectId: derivedProjectId,
      invoiceNumber: formNumber.trim(),
      date: format(new Date(), "yyyy-MM-dd"),
      clientName: proj?.client ?? proj?.name ?? "",
      dispatchEntryIds: entryIds,
    });
    setIsSubmitting(false);
    if (success) {
      setCreateOpen(false);
      setFormNumber("");
      setSelectedGuides(new Set());
      fetchDispatch();
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleteSubmitting(true);
    const success = await deleteInvoice(deleteTarget.id);
    setDeleteSubmitting(false);
    if (success) setDeleteTarget(null);
  }

  // ── Filtered + KPIs ──
  const filteredInvoices = useMemo(() => {
    return invoices.filter((inv) => {
      if (projectFilter !== "all" && inv.projectId !== projectFilter) return false;
      if (statusFilter !== "all" && inv.status !== statusFilter) return false;
      return true;
    });
  }, [invoices, projectFilter, statusFilter]);

  const kpis = useMemo(() => {
    let total = 0;
    let paid = 0;
    let pending = 0;
    for (const inv of filteredInvoices) {
      total += inv.total;
      if (inv.status === "paid") paid += inv.total;
      else pending += inv.total;
    }
    return { total, paid, pending, count: filteredInvoices.length };
  }, [filteredInvoices]);

  // ── Columns ──
  const columns = useMemo<ColumnDef<Invoice, unknown>[]>(
    () => [
      {
        accessorKey: "invoiceNumber",
        header: "N° Factura",
        cell: ({ row }) => <span className="font-medium">{row.original.invoiceNumber}</span>,
      },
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
      { accessorKey: "clientName", header: "Cliente" },
      {
        accessorKey: "total",
        header: "Total",
        cell: ({ row }) => <span className="font-medium">{formatCLP(row.original.total)}</span>,
      },
      {
        accessorKey: "status",
        header: "Estado",
        cell: ({ row }) => {
          const cfg = STATUS_CONFIG[row.original.status];
          return <Badge className={cfg.className}>{cfg.label}</Badge>;
        },
      },
      {
        id: "actions",
        header: "",
        cell: ({ row }) => {
          const inv = row.original;
          return (
            <div className="text-right">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Acciones"
                    className="size-7 cursor-pointer opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <IconDots className="size-4 text-gray-400" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {inv.status === "draft" && (
                    <DropdownMenuItem
                      className="cursor-pointer"
                      onClick={() => updateStatus(inv.id, "sent")}
                    >
                      Marcar como enviada
                    </DropdownMenuItem>
                  )}
                  {inv.status !== "paid" && (
                    <DropdownMenuItem
                      className="cursor-pointer"
                      onClick={() => updateStatus(inv.id, "paid")}
                    >
                      Marcar como pagada
                    </DropdownMenuItem>
                  )}
                  {inv.status === "sent" && (
                    <DropdownMenuItem
                      className="cursor-pointer"
                      onClick={() => updateStatus(inv.id, "draft")}
                    >
                      Revertir a borrador
                    </DropdownMenuItem>
                  )}
                  {inv.status !== "paid" && (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        className="cursor-pointer text-red-600 focus:text-red-600"
                        onClick={() => setDeleteTarget(inv)}
                      >
                        Eliminar
                      </DropdownMenuItem>
                    </>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          );
        },
        enableSorting: false,
      },
    ],
    [projectMap, updateStatus]
  );

  if (loading && invoices.length === 0) return <PageSkeleton showTitle showAction kpiCount={4} />;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-3xl font-bold tracking-tight">Facturación</h1>
        <Button onClick={() => setCreateOpen(true)} className="cursor-pointer">
          <IconPlus className="size-4 mr-1.5" />
          Crear factura
        </Button>
      </div>

      <TooltipProvider delayDuration={200}>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-1 mb-6">
          <KpiCard label="Facturas" value={kpis.count} tooltip="Total de facturas emitidas" />
          <KpiCard
            label="Total facturado"
            value={formatCLP(kpis.total)}
            tooltip="Suma de todas las facturas"
          />
          <KpiCard
            label="Pagado"
            value={formatCLP(kpis.paid)}
            tooltip="Total de facturas pagadas"
          />
          <KpiCard
            label="Pendiente"
            value={formatCLP(kpis.pending)}
            tooltip="Total de facturas pendientes de pago"
          />
        </div>
      </TooltipProvider>

      <DataTable
        columns={columns}
        data={filteredInvoices}
        showPeriodFilter
        defaultSorting={[{ id: "date", desc: true }]}
        emptyIcon={<IconFileInvoice className="size-8 text-gray-400" />}
        emptyTitle="Sin facturas"
        emptyDescription="Crea tu primera factura seleccionando guías de despacho"
        emptyAction={
          <Button onClick={() => setCreateOpen(true)} className="cursor-pointer">
            Crear factura
          </Button>
        }
        filters={
          [
            {
              key: "project",
              value: projectFilter,
              onChange: setProjectFilter,
              placeholder: "Proyecto",
              allLabel: "Todos los proyectos",
              options: projects.map((p) => ({ id: p.id, label: p.name })),
            },
            {
              key: "status",
              value: statusFilter,
              onChange: setStatusFilter,
              placeholder: "Estado",
              allLabel: "Todos los estados",
              options: [
                { id: "draft", label: "Borrador" },
                { id: "sent", label: "Enviada" },
                { id: "paid", label: "Pagada" },
              ],
            },
          ] satisfies FilterDef[]
        }
      />

      {/* Create Invoice Dialog */}
      <Dialog
        open={createOpen}
        onOpenChange={(o) => {
          setCreateOpen(o);
          if (!o) {
            setFormNumber("");
            setSelectedGuides(new Set());
          }
        }}
      >
        <DialogContent className="max-w-[36rem] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-lg font-medium">Crear factura</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-gray-600">N° Factura</Label>
              <Input
                variant="gris"
                placeholder="Ej: F-001"
                value={formNumber}
                onChange={(e) => setFormNumber(e.target.value)}
              />
            </div>

            {groupedByGuide.size === 0 ? (
              <p className="text-sm text-gray-400 py-6 text-center">
                No hay guías pendientes de facturar
              </p>
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-gray-600">
                    {groupedByGuide.size} guías sin facturar
                  </span>
                  <button
                    type="button"
                    onClick={toggleAll}
                    className="text-xs font-medium text-gray-500 hover:text-gray-900 transition-colors cursor-pointer"
                  >
                    {selectedGuides.size === groupedByGuide.size
                      ? "Deseleccionar todo"
                      : "Seleccionar todo"}
                  </button>
                </div>
                <Table>
                  <TableHeader>
                    <TableRow className="bg-gris rounded-t-2xl">
                      <TableHead className="w-10" />
                      <TableHead>Guía</TableHead>
                      <TableHead>Proyecto</TableHead>
                      <TableHead>Fecha</TableHead>
                      <TableHead className="text-right">Componentes</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {[...groupedByGuide.entries()].map(([guide, entries]) => {
                      const isSelected = selectedGuides.has(guide);
                      const total = entries.reduce(
                        (s, e) => s + e.quantity * (variableMap[e.variableId]?.price ?? 0),
                        0
                      );
                      const qty = entries.reduce((s, e) => s + e.quantity, 0);
                      const projName = entries[0]?.projectId
                        ? (projectMap[entries[0].projectId] ?? "")
                        : "";
                      return (
                        <TableRow
                          key={guide}
                          className={`cursor-pointer transition-colors ${isSelected ? "bg-gray-50" : "bg-white hover:bg-gray-100/50"}`}
                          onClick={() => toggleGuide(guide)}
                        >
                          <TableCell className="w-10">
                            <div
                              className={`size-4 rounded border-2 transition-colors flex items-center justify-center ${isSelected ? "bg-gray-900 border-gray-900" : "border-gray-300"}`}
                            >
                              {isSelected && (
                                <svg
                                  className="size-3 text-white"
                                  fill="none"
                                  viewBox="0 0 24 24"
                                  stroke="currentColor"
                                  strokeWidth={3}
                                  role="img"
                                  aria-label="Seleccionado"
                                >
                                  <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    d="M5 13l4 4L19 7"
                                  />
                                </svg>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="font-medium">{guide}</TableCell>
                          <TableCell className="font-medium text-gray-600">{projName}</TableCell>
                          <TableCell className="font-medium text-gray-600">
                            {entries[0]?.date ?? ""}
                          </TableCell>
                          <TableCell className="font-medium text-right">{qty}</TableCell>
                          <TableCell className="font-medium text-right">
                            {formatCLP(total)}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </>
            )}

            {selectedGuides.size > 0 && (
              <div className="bg-gris rounded-xl p-3 flex items-center justify-between">
                <span className="text-sm font-medium text-gray-600">
                  {selectedGuides.size} guías seleccionadas
                </span>
                <span className="text-lg font-medium">{formatCLP(selectedTotal)}</span>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setCreateOpen(false);
                setFormNumber("");
                setSelectedGuides(new Set());
              }}
              className="cursor-pointer"
            >
              Cancelar
            </Button>
            <Button
              onClick={handleCreate}
              disabled={isSubmitting || selectedGuides.size === 0 || !formNumber.trim()}
              className="cursor-pointer"
            >
              {isSubmitting ? <Loader2 className="size-4 animate-spin" /> : "Crear factura"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <DeleteConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Eliminar factura"
        description={`¿Eliminar la factura ${deleteTarget?.invoiceNumber}? Esta acción no se puede deshacer.`}
        onConfirm={handleDelete}
        isSubmitting={deleteSubmitting}
      />
    </div>
  );
}
