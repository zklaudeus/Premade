"use client";

import { DataTable } from "@/components/DataTable";
import { DeleteConfirmDialog } from "@/components/DeleteConfirmDialog";
import type { FilterDef } from "@/components/FilterDropdown";
import { PageSkeleton } from "@/components/PageSkeleton";
import { formatCLP } from "@/lib/format";
import type { BillingEntry } from "@premade/types";
import { Badge } from "@premade/ui/components/badge";
import { Button } from "@premade/ui/components/button";
import { Card, CardContent } from "@premade/ui/components/card";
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
import { Label } from "@premade/ui/components/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@premade/ui/components/select";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@premade/ui/components/tooltip";
import { IconDots, IconReceipt } from "@tabler/icons-react";
import type { ColumnDef } from "@tanstack/react-table";
import { Loader2 } from "lucide-react";
import { useMemo, useState } from "react";
import { PagoDetailDrawer } from "./_components/PagoDetailDrawer";
import { STATUS_CONFIG, usePagosData } from "./_hooks/usePagosData";

/** Check if a billing entry's month is incomplete (today < last day of that month) */
function isPartialMonth(entry: BillingEntry): boolean {
  const m = entry.month;
  if (!m) return false;
  const [yStr, mStr] = m.split("-");
  const year = Number(yStr);
  const mon = Number(mStr);
  const lastDay = new Date(year, mon, 0).getDate();
  const today = new Date();
  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  const endStr = `${m}-${String(lastDay).padStart(2, "0")}`;
  return todayStr < endStr;
}

function formatCutoffDate(): string {
  const t = new Date();
  return `${String(t.getDate()).padStart(2, "0")}/${String(t.getMonth() + 1).padStart(2, "0")}/${t.getFullYear()}`;
}

const MONTH_OPTIONS = [
  { value: "01", label: "Enero" },
  { value: "02", label: "Febrero" },
  { value: "03", label: "Marzo" },
  { value: "04", label: "Abril" },
  { value: "05", label: "Mayo" },
  { value: "06", label: "Junio" },
  { value: "07", label: "Julio" },
  { value: "08", label: "Agosto" },
  { value: "09", label: "Septiembre" },
  { value: "10", label: "Octubre" },
  { value: "11", label: "Noviembre" },
  { value: "12", label: "Diciembre" },
];

const CURRENT_YEAR = String(new Date().getFullYear());
const CURRENT_MONTH_NUM = String(new Date().getMonth() + 1).padStart(2, "0");

const YEAR_OPTIONS = Array.from({ length: 3 }, (_, i) => {
  const y = String(Number(CURRENT_YEAR) - i);
  return { value: y, label: y };
});

export default function PagosPage() {
  const {
    loading,
    entries,
    generating,
    effectiveEntries,
    effectiveCrews,
    workers,
    projectMap,
    crewMap,
    workerMap,
    totalAmount,
    crewFilter,
    setCrewFilter,
    statusFilter,
    setStatusFilter,
    generateMonthlyReport,
    generateWorkerReport,
    updateStatus,
    deleteEntry,
  } = usePagosData();

  // ─── UI state ─────────────────────────────────────────────
  const [reportType, setReportType] = useState<"crew" | "worker">("crew");
  const [genCrewId, setGenCrewId] = useState("");
  const [genWorkerId, setGenWorkerId] = useState("");
  const [genMonth, setGenMonth] = useState(CURRENT_MONTH_NUM);
  const [genYear, setGenYear] = useState(CURRENT_YEAR);

  const [selectedEntry, setSelectedEntry] = useState<BillingEntry | null>(null);
  const [confirmAction, setConfirmAction] = useState<{
    id: string;
    status: "unpaid" | "paid";
    label: string;
  } | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  // ─── Handlers ─────────────────────────────────────────────
  async function handleGenerate() {
    if (!genMonth) return;
    const monthValue = `${genYear}-${genMonth}`;

    let success = false;
    if (reportType === "worker") {
      if (!genWorkerId) return;
      success = await generateWorkerReport({ workerId: genWorkerId, month: monthValue });
      if (success) setGenWorkerId("");
    } else {
      if (!genCrewId) return;
      success = await generateMonthlyReport({ crewId: genCrewId, month: monthValue });
      if (success) setGenCrewId("");
    }

    if (success) {
      setGenMonth(CURRENT_MONTH_NUM);
    }
  }

  async function handleUpdateStatus(id: string, status: "unpaid" | "paid") {
    await updateStatus(id, status);
    setConfirmAction(null);
  }

  async function handleDelete(id: string) {
    await deleteEntry(id);
    setDeleteConfirmId(null);
  }

  // ─── Columns ──────────────────────────────────────────────
  const columns = useMemo<ColumnDef<BillingEntry, unknown>[]>(
    () => [
      {
        accessorKey: "crewId",
        header: "Cuadrilla",
        cell: ({ row }) => (
          <span className="font-medium">{crewMap[row.original.crewId] ?? row.original.crewId}</span>
        ),
      },
      {
        id: "worker",
        header: "Trabajador",
        cell: ({ row }) => {
          const w = row.original;
          if (!w.workerId) return <span className="text-gray-400 font-medium">—</span>;
          return (
            <span className="font-medium">
              {w.workerName ?? workerMap[w.workerId] ?? w.workerId}
            </span>
          );
        },
      },
      {
        accessorKey: "period",
        header: "Período",
        cell: ({ row }) => {
          const entry = row.original;
          const partial = isPartialMonth(entry);
          return (
            <span className="font-medium text-gray-600 flex items-center gap-1.5">
              {entry.period}
              {partial && (
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <span className="text-xs cursor-default">⚠️</span>
                    </TooltipTrigger>
                    <TooltipContent>
                      <p className="text-xs">Mes en curso — datos hasta {formatCutoffDate()}</p>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              )}
            </span>
          );
        },
      },
      {
        accessorKey: "totalAmount",
        header: "Total",
        cell: ({ row }) => (
          <span className="font-medium">{formatCLP(row.original.totalAmount)}</span>
        ),
      },
      {
        accessorKey: "status",
        header: "Estado",
        cell: ({ row }) => {
          const s = STATUS_CONFIG[row.original.status] ?? STATUS_CONFIG.unpaid;
          return <Badge className={s.className}>{s.label}</Badge>;
        },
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
                    className="size-7 cursor-pointer transition-opacity"
                    aria-label="Acciones"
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
                      setSelectedEntry(entry);
                    }}
                  >
                    Ver detalle
                  </DropdownMenuItem>
                  {entry.status !== "paid" && (
                    <DropdownMenuItem
                      className="cursor-pointer"
                      onClick={(e) => {
                        e.stopPropagation();
                        setConfirmAction({
                          id: entry.id,
                          status: "paid",
                          label: "marcar como pagado",
                        });
                      }}
                    >
                      Marcar pagado
                    </DropdownMenuItem>
                  )}
                  {entry.status === "paid" && (
                    <DropdownMenuItem
                      className="cursor-pointer"
                      onClick={(e) => {
                        e.stopPropagation();
                        setConfirmAction({
                          id: entry.id,
                          status: "unpaid",
                          label: "marcar como pendiente",
                        });
                      }}
                    >
                      Marcar pendiente
                    </DropdownMenuItem>
                  )}
                  {entry.status !== "paid" && (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        className="cursor-pointer text-red-600"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeleteConfirmId(entry.id);
                        }}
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
    [crewMap, workerMap]
  );

  // ─── Loading ──────────────────────────────────────────────
  if (loading && entries.length === 0) return <PageSkeleton showTitle kpiCount={0} />;

  // ─── Render ───────────────────────────────────────────────
  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-medium tracking-tight">Pagos</h1>
      </div>

      {/* Generate Report Card */}
      <Card className="mb-6">
        <CardContent className="pt-4">
          <p className="text-sm text-gray-500 font-medium mb-4">Generar informe mensual</p>

          {/* Report type toggle */}
          <div className="flex gap-2 mb-4">
            <Button
              variant={reportType === "crew" ? "default" : "gris"}
              size="sm"
              className="cursor-pointer rounded-full"
              onClick={() => setReportType("crew")}
            >
              Por cuadrilla
            </Button>
            <Button
              variant={reportType === "worker" ? "default" : "gris"}
              size="sm"
              className="cursor-pointer rounded-full"
              onClick={() => setReportType("worker")}
            >
              Por trabajador
            </Button>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {reportType === "crew" ? (
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-gray-600">Cuadrilla</Label>
                <Select value={genCrewId} onValueChange={setGenCrewId}>
                  <SelectTrigger variant="gris">
                    <SelectValue placeholder="Seleccionar cuadrilla" />
                  </SelectTrigger>
                  <SelectContent>
                    {effectiveCrews.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : (
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-gray-600">Trabajador</Label>
                <Select value={genWorkerId} onValueChange={setGenWorkerId}>
                  <SelectTrigger variant="gris">
                    <SelectValue placeholder="Seleccionar trabajador" />
                  </SelectTrigger>
                  <SelectContent>
                    {workers
                      .filter((w) => w.status === "active")
                      .map((w) => (
                        <SelectItem key={w.id} value={w.id}>
                          {w.name}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-gray-600">Mes</Label>
              <Select value={genMonth} onValueChange={setGenMonth}>
                <SelectTrigger variant="gris">
                  <SelectValue placeholder="Seleccionar mes" />
                </SelectTrigger>
                <SelectContent>
                  {MONTH_OPTIONS.map((m) => (
                    <SelectItem key={m.value} value={m.value}>
                      {m.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-gray-600">Año</Label>
              <Select value={genYear} onValueChange={setGenYear}>
                <SelectTrigger variant="gris">
                  <SelectValue placeholder="Seleccionar año" />
                </SelectTrigger>
                <SelectContent>
                  {YEAR_OPTIONS.map((y) => (
                    <SelectItem key={y.value} value={y.value}>
                      {y.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-end">
              <Button
                onClick={handleGenerate}
                disabled={
                  generating || !genMonth || (reportType === "crew" ? !genCrewId : !genWorkerId)
                }
                className="cursor-pointer w-full"
              >
                {generating ? (
                  <>
                    <Loader2 className="size-4 animate-spin" /> Generando...
                  </>
                ) : (
                  "Generar informe"
                )}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Total */}
      {effectiveEntries.length > 0 && (
        <div className="flex justify-end mb-4">
          <div className="text-right">
            <p className="text-sm text-gray-500 font-medium">Total general</p>
            <p className="text-2xl font-medium">{formatCLP(totalAmount)}</p>
          </div>
        </div>
      )}

      <DataTable
        columns={columns}
        data={effectiveEntries}
        showPeriodFilter={false}
        onRowClick={(entry) => setSelectedEntry(entry)}
        emptyIcon={<IconReceipt className="size-8 text-gray-400" />}
        emptyTitle="Sin informes de pago"
        emptyDescription="Genera tu primer informe seleccionando cuadrilla y mes"
        filters={
          [
            {
              key: "crew",
              value: crewFilter,
              onChange: setCrewFilter,
              placeholder: "Cuadrilla",
              allLabel: "Todas las cuadrillas",
              options: effectiveCrews.map((c) => ({ id: c.id, label: c.name })),
            },
            {
              key: "status",
              value: statusFilter,
              onChange: setStatusFilter,
              placeholder: "Estado",
              allLabel: "Todos los estados",
              options: [
                { id: "unpaid", label: "Pendiente" },
                { id: "paid", label: "Pagado" },
              ],
            },
          ] satisfies FilterDef[]
        }
      />

      <PagoDetailDrawer
        entry={selectedEntry}
        onClose={() => setSelectedEntry(null)}
        projectMap={projectMap}
        crewMap={crewMap}
        workerMap={workerMap}
      />

      {/* Status change confirmation */}
      <Dialog
        open={confirmAction !== null}
        onOpenChange={(open) => !open && setConfirmAction(null)}
      >
        <DialogContent className="max-w-[28rem]">
          <DialogHeader>
            <DialogTitle className="text-lg font-medium">Confirmar acción</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-gray-500">
            ¿Estás seguro de {confirmAction?.label} este informe?
          </p>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setConfirmAction(null)}
              className="cursor-pointer"
            >
              Cancelar
            </Button>
            <Button
              onClick={() =>
                confirmAction && handleUpdateStatus(confirmAction.id, confirmAction.status)
              }
              className="cursor-pointer"
            >
              Confirmar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <DeleteConfirmDialog
        open={deleteConfirmId !== null}
        onOpenChange={(open) => !open && setDeleteConfirmId(null)}
        title="Eliminar informe"
        description="¿Estás seguro de eliminar este informe de pago? Esta acción no se puede deshacer."
        onConfirm={() => {
          if (deleteConfirmId) handleDelete(deleteConfirmId);
        }}
      />
    </div>
  );
}
