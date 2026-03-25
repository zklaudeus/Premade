"use client";

import { DataTable } from "@/components/DataTable";
import { DeleteConfirmDialog } from "@/components/DeleteConfirmDialog";
import type { FilterDef } from "@/components/FilterDropdown";
import { GuideDetailDrawer } from "@/components/GuideDetailDrawer";
import { KpiCard } from "@/components/KpiCard";
import { PageSkeleton } from "@/components/PageSkeleton";
import { formatCLP, formatDateShort } from "@/lib/format";
import { buildGuideData, printGuides } from "@/lib/print-guide";
import type { Invoice } from "@premade/types";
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
import {
  IconChevronDown,
  IconChevronRight,
  IconDots,
  IconFileInvoice,
  IconPlus,
} from "@tabler/icons-react";
import type { ColumnDef } from "@tanstack/react-table";
import { useMemo, useState } from "react";
import { CreateInvoiceDialog } from "./_components/CreateInvoiceDialog";
import { STATUS_CONFIG, resolveStatus, useFacturacionData } from "./_hooks/useFacturacionData";

export default function FacturacionPage() {
  const {
    loading,
    invoices,
    projects,
    filteredInvoices,
    dispatchEntries,
    projectMap,
    variableMap,
    productNameMap,
    groupedByGuide,
    kpis,
    projectFilter,
    setProjectFilter,
    statusFilter,
    setStatusFilter,
    createInvoice,
    updateStatus,
    deleteInvoice,
    fetchDispatch,
  } = useFacturacionData();

  // ─── UI state ─────────────────────────────────────────────
  const [createOpen, setCreateOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Invoice | null>(null);
  const [deleteSubmitting, setDeleteSubmitting] = useState(false);
  const [expandedInvoiceId, setExpandedInvoiceId] = useState<string | null>(null);
  const [guideDrawerOpen, setGuideDrawerOpen] = useState(false);
  const [selectedGuide, setSelectedGuide] = useState<string | null>(null);

  // ─── Handlers ─────────────────────────────────────────────
  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleteSubmitting(true);
    const success = await deleteInvoice(deleteTarget.id);
    setDeleteSubmitting(false);
    if (success) setDeleteTarget(null);
  }

  async function handleCreateInvoice(payload: {
    projectId: string;
    invoiceNumber: string;
    date: string;
    clientName: string;
    dispatchEntryIds: string[];
    paid: boolean;
  }) {
    return createInvoice(payload);
  }

  // ─── Columns ──────────────────────────────────────────────
  const columns = useMemo<ColumnDef<Invoice, unknown>[]>(
    () => [
      {
        id: "expand",
        header: "",
        cell: ({ row }) => {
          const inv = row.original;
          const isExpanded = expandedInvoiceId === inv.id;
          const hasGuides = inv.guideNumbers && inv.guideNumbers.length > 0;
          if (!hasGuides) return null;
          return (
            <button
              type="button"
              className="cursor-pointer p-0.5 rounded hover:bg-gray-100 transition-colors"
              onClick={(e) => {
                e.stopPropagation();
                setExpandedInvoiceId(isExpanded ? null : inv.id);
              }}
            >
              {isExpanded ? (
                <IconChevronDown className="size-4 text-gray-400" />
              ) : (
                <IconChevronRight className="size-4 text-gray-400" />
              )}
            </button>
          );
        },
        enableSorting: false,
      },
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
          const st = resolveStatus(row.original.status);
          const cfg = STATUS_CONFIG[st];
          return <Badge className={cfg.className}>{cfg.label}</Badge>;
        },
      },
      {
        id: "actions",
        header: "",
        cell: ({ row }) => {
          const inv = row.original;
          const st = resolveStatus(inv.status);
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
                  {inv.guideNumbers && inv.guideNumbers.length > 0 && (
                    <>
                      <DropdownMenuItem
                        className="cursor-pointer"
                        onClick={() => {
                          const guides = (inv.guideNumbers ?? []).map((g) =>
                            buildGuideData(
                              g,
                              dispatchEntries,
                              variableMap,
                              productNameMap,
                              projectMap
                            )
                          );
                          printGuides(guides);
                        }}
                      >
                        Imprimir guías
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                    </>
                  )}
                  {st === "unpaid" ? (
                    <DropdownMenuItem
                      className="cursor-pointer"
                      onClick={() => updateStatus(inv.id, "paid")}
                    >
                      Marcar como pagada
                    </DropdownMenuItem>
                  ) : (
                    <DropdownMenuItem
                      className="cursor-pointer"
                      onClick={() => updateStatus(inv.id, "unpaid")}
                    >
                      Marcar como pendiente
                    </DropdownMenuItem>
                  )}
                  {st === "unpaid" && (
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
    [projectMap, updateStatus, expandedInvoiceId, dispatchEntries, variableMap, productNameMap]
  );

  // ─── Loading ──────────────────────────────────────────────
  if (loading && invoices.length === 0) return <PageSkeleton showTitle showAction kpiCount={4} />;

  // ─── Render ───────────────────────────────────────────────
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
        renderSubRow={(invoice: Invoice) => {
          if (expandedInvoiceId !== invoice.id) return null;
          const guides = invoice.guideNumbers ?? [];
          if (guides.length === 0) return null;
          return (
            <div className="px-4 py-3 bg-gray-50/80 border-t border-gray-100">
              <p className="text-xs font-medium text-gray-500 mb-2">
                Guías de despacho ({guides.length})
              </p>
              <div className="flex flex-wrap gap-2">
                {guides.map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => {
                      setSelectedGuide(g);
                      setGuideDrawerOpen(true);
                    }}
                    className="text-sm font-medium bg-white border border-gray-200 rounded-lg px-3 py-1.5 hover:bg-gray-100 transition-colors cursor-pointer"
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>
          );
        }}
      />

      <CreateInvoiceDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        groupedByGuide={groupedByGuide}
        projectMap={projectMap}
        variableMap={variableMap}
        projects={projects}
        onCreateInvoice={handleCreateInvoice}
        onSuccess={fetchDispatch}
      />

      <DeleteConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Eliminar factura"
        description={`¿Eliminar la factura ${deleteTarget?.invoiceNumber}? Esta acción no se puede deshacer.`}
        onConfirm={handleDelete}
        isSubmitting={deleteSubmitting}
      />

      <GuideDetailDrawer
        open={guideDrawerOpen}
        onOpenChange={setGuideDrawerOpen}
        guideNumber={selectedGuide}
        entries={dispatchEntries}
        variableMap={variableMap}
        productMap={productNameMap}
        projectMap={projectMap}
      />
    </div>
  );
}
