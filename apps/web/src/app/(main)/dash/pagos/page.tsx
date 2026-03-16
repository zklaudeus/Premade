"use client";

import { DataTable } from "@/components/DataTable";
import { DeleteConfirmDialog } from "@/components/DeleteConfirmDialog";
import type { FilterDef } from "@/components/FilterDropdown";
import { PageSkeleton } from "@/components/PageSkeleton";
import { formatCLP } from "@/lib/format";
import { useBillingStore } from "@/stores/billing-store";
import { useCrewStore } from "@/stores/crew-store";
import { useMockData } from "@/stores/mock-store";
import { useProjectStore } from "@/stores/project-store";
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
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@premade/ui/components/drawer";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@premade/ui/components/table";
import { IconDots, IconPrinter, IconReceipt } from "@tabler/icons-react";
import type { ColumnDef } from "@tanstack/react-table";
import { Loader2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

const STATUS_CONFIG = {
  draft: { label: "Borrador", className: "bg-gray-100 text-gray-700 border-gray-200" },
  approved: { label: "Aprobado", className: "bg-blue-50 text-blue-700 border-blue-200" },
  paid: { label: "Pagado", className: "bg-green-50 text-green-700 border-green-200" },
} as const satisfies Record<string, { label: string; className: string }>;

export default function PagosPage() {
  const { entries, loading, generating, fetchEntries, generateReport, updateStatus, deleteEntry } =
    useBillingStore();
  const { projects, fetchProjects } = useProjectStore();
  const { crews, fetchCrews } = useCrewStore();
  const { hasMock, mockData } = useMockData();

  const [projectFilter, setProjectFilter] = useState("all");
  const [crewFilter, setCrewFilter] = useState("all");

  // Generate form
  const [genProjectId, setGenProjectId] = useState("");
  const [genCrewId, setGenCrewId] = useState("");
  const [genStartDate, setGenStartDate] = useState("");
  const [genEndDate, setGenEndDate] = useState("");

  // Detail / actions
  const [selectedEntry, setSelectedEntry] = useState<BillingEntry | null>(null);
  const [confirmAction, setConfirmAction] = useState<{
    id: string;
    status: "draft" | "approved" | "paid";
    label: string;
  } | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  useEffect(() => {
    fetchProjects();
    fetchCrews();
  }, [fetchProjects, fetchCrews]);

  useEffect(() => {
    const filters: Record<string, string> = {};
    if (projectFilter !== "all") filters.projectId = projectFilter;
    if (crewFilter !== "all") filters.crewId = crewFilter;
    fetchEntries(filters);
  }, [projectFilter, crewFilter, fetchEntries]);

  // Effective data (merge mock)
  const effectiveEntries = useMemo(
    () => (hasMock && mockData ? [...entries, ...mockData.billingEntries] : entries),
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
    const m: Record<string, string> = {};
    for (const p of effectiveProjects) m[p.id] = p.name;
    return m;
  }, [effectiveProjects]);
  const crewMap = useMemo(() => {
    const m: Record<string, string> = {};
    for (const c of effectiveCrews) m[c.id] = c.name;
    return m;
  }, [effectiveCrews]);
  const totalAmount = useMemo(
    () => effectiveEntries.reduce((s, e) => s + e.totalAmount, 0),
    [effectiveEntries]
  );

  async function handleGenerate() {
    if (!genProjectId || !genCrewId || !genStartDate || !genEndDate) return;
    const success = await generateReport({
      projectId: genProjectId,
      crewId: genCrewId,
      startDate: genStartDate,
      endDate: genEndDate,
    });
    if (success) {
      const filters: Record<string, string> = {};
      if (projectFilter !== "all") filters.projectId = projectFilter;
      if (crewFilter !== "all") filters.crewId = crewFilter;
      fetchEntries(filters);
      setGenProjectId("");
      setGenCrewId("");
      setGenStartDate("");
      setGenEndDate("");
    }
  }

  async function handleUpdateStatus(id: string, status: "draft" | "approved" | "paid") {
    await updateStatus(id, status);
    setConfirmAction(null);
  }

  async function handleDelete(id: string) {
    await deleteEntry(id);
    setDeleteConfirmId(null);
  }

  const columns = useMemo<ColumnDef<BillingEntry, unknown>[]>(
    () => [
      {
        accessorKey: "projectId",
        header: "Proyecto",
        cell: ({ row }) => projectMap[row.original.projectId] ?? row.original.projectId,
      },
      {
        accessorKey: "crewId",
        header: "Cuadrilla",
        cell: ({ row }) => (
          <span className="text-gray-600">
            {crewMap[row.original.crewId] ?? row.original.crewId}
          </span>
        ),
      },
      {
        accessorKey: "period",
        header: "Período",
        cell: ({ row }) => <span className="text-gray-600">{row.original.period}</span>,
      },
      {
        accessorKey: "totalAmount",
        header: "Total",
        cell: ({ row }) => formatCLP(row.original.totalAmount),
      },
      {
        accessorKey: "status",
        header: "Estado",
        cell: ({ row }) => {
          const s = STATUS_CONFIG[row.original.status] ?? STATUS_CONFIG.draft;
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
                    className="size-7 cursor-pointer opacity-0 group-hover:opacity-100 transition-opacity"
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
                  {entry.status === "draft" && (
                    <DropdownMenuItem
                      className="cursor-pointer"
                      onClick={(e) => {
                        e.stopPropagation();
                        setConfirmAction({ id: entry.id, status: "approved", label: "aprobar" });
                      }}
                    >
                      Aprobar
                    </DropdownMenuItem>
                  )}
                  {entry.status === "approved" && (
                    <>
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
                      <DropdownMenuItem
                        className="cursor-pointer"
                        onClick={(e) => {
                          e.stopPropagation();
                          setConfirmAction({
                            id: entry.id,
                            status: "draft",
                            label: "revertir a borrador",
                          });
                        }}
                      >
                        Revertir a borrador
                      </DropdownMenuItem>
                    </>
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
    [projectMap, crewMap]
  );

  if (loading && entries.length === 0) return <PageSkeleton showTitle kpiCount={0} />;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-3xl font-bold tracking-tight">Pagos Cuadrillas</h1>
      </div>

      {/* Generate Report Card */}
      <Card className="mb-6">
        <CardContent className="pt-4">
          <p className="text-sm text-gray-500 font-medium mb-4">Generar informe</p>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-gray-600">Proyecto</Label>
              <Select value={genProjectId} onValueChange={setGenProjectId}>
                <SelectTrigger variant="gris">
                  <SelectValue placeholder="Proyecto" />
                </SelectTrigger>
                <SelectContent>
                  {effectiveProjects.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-gray-600">Cuadrilla</Label>
              <Select value={genCrewId} onValueChange={setGenCrewId}>
                <SelectTrigger variant="gris">
                  <SelectValue placeholder="Cuadrilla" />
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
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-gray-600">Desde</Label>
              <Input
                variant="gris"
                type="date"
                value={genStartDate}
                onChange={(e) => setGenStartDate(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-gray-600">Hasta</Label>
              <Input
                variant="gris"
                type="date"
                value={genEndDate}
                onChange={(e) => setGenEndDate(e.target.value)}
              />
            </div>
          </div>
          <Button
            onClick={handleGenerate}
            disabled={generating || !genProjectId || !genCrewId || !genStartDate || !genEndDate}
            className="mt-4 cursor-pointer"
          >
            {generating ? (
              <>
                <Loader2 className="size-4 animate-spin" /> Generando...
              </>
            ) : (
              "Generar informe"
            )}
          </Button>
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
        emptyDescription="Genera tu primer informe seleccionando proyecto, cuadrilla y período"
        filters={
          [
            {
              key: "project",
              value: projectFilter,
              onChange: setProjectFilter,
              placeholder: "Proyecto",
              allLabel: "Todos los proyectos",
              options: effectiveProjects.map((p) => ({ id: p.id, label: p.name })),
            },
            {
              key: "crew",
              value: crewFilter,
              onChange: setCrewFilter,
              placeholder: "Cuadrilla",
              allLabel: "Todas las cuadrillas",
              options: effectiveCrews.map((c) => ({ id: c.id, label: c.name })),
            },
          ] satisfies FilterDef[]
        }
      />

      {/* Detail Drawer */}
      <Drawer
        direction="right"
        open={selectedEntry !== null}
        onOpenChange={(open) => !open && setSelectedEntry(null)}
      >
        <DrawerContent className="h-full w-full max-w-[32rem] ml-auto">
          <DrawerHeader className="flex items-center justify-between">
            <DrawerTitle className="text-lg font-medium">Detalle del informe</DrawerTitle>
            <Button
              variant="outline"
              size="sm"
              className="cursor-pointer gap-1.5"
              onClick={() => window.print()}
            >
              <IconPrinter className="size-4" />
              Imprimir
            </Button>
          </DrawerHeader>
          {selectedEntry && (
            <div className="px-4 overflow-y-auto hide-scrollbar print-area">
              <div className="grid grid-cols-2 gap-4 mb-6">
                <div>
                  <p className="text-xs text-gray-500 font-medium">Proyecto</p>
                  <p className="text-sm font-medium">
                    {projectMap[selectedEntry.projectId] ?? selectedEntry.projectId}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 font-medium">Cuadrilla</p>
                  <p className="text-sm font-medium">
                    {crewMap[selectedEntry.crewId] ?? selectedEntry.crewId}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 font-medium">Período</p>
                  <p className="text-sm font-medium">{selectedEntry.period}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 font-medium">Estado</p>
                  <Badge className={STATUS_CONFIG[selectedEntry.status]?.className ?? ""}>
                    {STATUS_CONFIG[selectedEntry.status]?.label ?? selectedEntry.status}
                  </Badge>
                </div>
              </div>
              <Table>
                <TableHeader>
                  <TableRow className="bg-gris rounded-t-2xl">
                    <TableHead>Variable</TableHead>
                    <TableHead>Cantidad</TableHead>
                    <TableHead>m²</TableHead>
                    <TableHead>Tarifa/m²</TableHead>
                    <TableHead className="text-right">Subtotal</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {selectedEntry.items.map((item) => (
                    <TableRow
                      key={item.variableId}
                      className="bg-white hover:bg-gray-100/50 transition-colors"
                    >
                      <TableCell className="font-medium">{item.variableName}</TableCell>
                      <TableCell className="font-medium text-gray-600">{item.quantity}</TableCell>
                      <TableCell className="font-medium text-gray-600">{item.m2 ?? "—"}</TableCell>
                      <TableCell className="font-medium text-gray-600">
                        {item.ratePerM2 ? formatCLP(item.ratePerM2) : "—"}
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        {formatCLP(item.subtotal)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <div className="flex justify-end mt-4 pt-4 border-t border-gray-200">
                <div className="text-right">
                  <p className="text-sm text-gray-500 font-medium">Total</p>
                  <p className="text-2xl font-medium">{formatCLP(selectedEntry.totalAmount)}</p>
                </div>
              </div>
            </div>
          )}
        </DrawerContent>
      </Drawer>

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
