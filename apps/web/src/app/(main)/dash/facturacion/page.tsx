"use client";

import { formatCLP } from "@/lib/format";
import { useBillingStore } from "@/stores/billing-store";
import { useCrewStore } from "@/stores/crew-store";
import { useProjectStore } from "@/stores/project-store";
import type { BillingEntry } from "@premade/types";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@premade/ui/components/table";
import { IconDots, IconReceipt } from "@tabler/icons-react";
import { Loader2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

const STATUS_CONFIG = {
  draft: { label: "Borrador", className: "bg-gray-100 text-gray-700 border-gray-200" },
  approved: { label: "Aprobado", className: "bg-blue-50 text-blue-700 border-blue-200" },
  paid: { label: "Pagado", className: "bg-green-50 text-green-700 border-green-200" },
} as const satisfies Record<string, { label: string; className: string }>;

export default function FacturacionPage() {
  const { entries, loading, generating, fetchEntries, generateReport, updateStatus } =
    useBillingStore();
  const { projects, fetchProjects } = useProjectStore();
  const { crews, fetchCrews } = useCrewStore();

  const [projectFilter, setProjectFilter] = useState<string>("all");
  const [crewFilter, setCrewFilter] = useState<string>("all");

  // Generate form
  const [genProjectId, setGenProjectId] = useState("");
  const [genCrewId, setGenCrewId] = useState("");
  const [genStartDate, setGenStartDate] = useState("");
  const [genEndDate, setGenEndDate] = useState("");

  // Detail view
  const [selectedEntry, setSelectedEntry] = useState<BillingEntry | null>(null);

  // Status change confirmation
  const [confirmAction, setConfirmAction] = useState<{
    id: string;
    status: string;
    label: string;
  } | null>(null);

  useEffect(() => {
    fetchProjects();
    fetchCrews();
    fetchEntries();
  }, [fetchProjects, fetchCrews, fetchEntries]);

  useEffect(() => {
    const filters: Record<string, string> = {};
    if (projectFilter && projectFilter !== "all") filters.projectId = projectFilter;
    if (crewFilter && crewFilter !== "all") filters.crewId = crewFilter;
    fetchEntries(filters);
  }, [projectFilter, crewFilter, fetchEntries]);

  const projectMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const p of projects) map[p.id] = p.name;
    return map;
  }, [projects]);

  const crewMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const c of crews) map[c.id] = c.name;
    return map;
  }, [crews]);

  const totalAmount = useMemo(() => entries.reduce((sum, e) => sum + e.totalAmount, 0), [entries]);

  async function handleGenerate() {
    if (!genProjectId || !genCrewId || !genStartDate || !genEndDate) return;
    const success = await generateReport({
      projectId: genProjectId,
      crewId: genCrewId,
      startDate: genStartDate,
      endDate: genEndDate,
    });
    if (success) {
      // Refresh list
      const filters: Record<string, string> = {};
      if (projectFilter && projectFilter !== "all") filters.projectId = projectFilter;
      if (crewFilter && crewFilter !== "all") filters.crewId = crewFilter;
      fetchEntries(filters);
      // Reset form
      setGenProjectId("");
      setGenCrewId("");
      setGenStartDate("");
      setGenEndDate("");
    }
  }

  async function handleUpdateStatus(id: string, status: string) {
    await updateStatus(id, status);
    setConfirmAction(null);
  }

  if (loading && entries.length === 0) {
    return (
      <div>
        <div className="flex items-center justify-between mb-6">
          <Skeleton className="h-8 w-40" />
        </div>
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={`sk-${i}`} className="h-12 w-full" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Facturación</h1>
      </div>

      {/* Generate Report Card */}
      <Card className="mb-6">
        <CardContent className="pt-4">
          <p className="text-sm text-gray-500 font-semibold mb-4">Generar informe</p>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600">Proyecto</Label>
              <Select value={genProjectId} onValueChange={setGenProjectId}>
                <SelectTrigger variant="gris">
                  <SelectValue placeholder="Proyecto" />
                </SelectTrigger>
                <SelectContent>
                  {projects.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600">Cuadrilla</Label>
              <Select value={genCrewId} onValueChange={setGenCrewId}>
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
              <Label className="text-xs font-semibold text-gray-600">Desde</Label>
              <Input
                variant="gris"
                type="date"
                value={genStartDate}
                onChange={(e) => setGenStartDate(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600">Hasta</Label>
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
                <Loader2 className="size-4 animate-spin" />
                Generando...
              </>
            ) : (
              "Generar informe"
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Filters */}
      <div className="flex items-center gap-3 mb-4">
        <Select value={projectFilter} onValueChange={setProjectFilter}>
          <SelectTrigger variant="gris" className="w-[14rem]">
            <SelectValue placeholder="Todos los proyectos" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos los proyectos</SelectItem>
            {projects.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={crewFilter} onValueChange={setCrewFilter}>
          <SelectTrigger variant="gris" className="w-[14rem]">
            <SelectValue placeholder="Todas las cuadrillas" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas las cuadrillas</SelectItem>
            {crews.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Billing Entries Table */}
      {entries.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="rounded-full bg-gris p-4 mb-4">
            <IconReceipt className="size-8 text-gray-400" />
          </div>
          <h3 className="text-lg font-semibold mb-1">Sin informes de facturación</h3>
          <p className="text-sm text-gray-500 mb-6 max-w-[20rem]">
            Genera tu primer informe seleccionando proyecto, cuadrilla y período
          </p>
        </div>
      ) : (
        <>
          <Table>
            <TableHeader>
              <TableRow className="bg-gris rounded-xl">
                <TableHead>Proyecto</TableHead>
                <TableHead>Cuadrilla</TableHead>
                <TableHead>Período</TableHead>
                <TableHead>Total</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {entries.map((entry) => {
                const status = STATUS_CONFIG[entry.status] ?? STATUS_CONFIG.draft;
                return (
                  <TableRow
                    key={entry.id}
                    className="bg-white hover:bg-gray-100/50 cursor-pointer transition-colors"
                    onClick={() => setSelectedEntry(entry)}
                  >
                    <TableCell className="font-semibold">
                      {projectMap[entry.projectId] ?? entry.projectId}
                    </TableCell>
                    <TableCell className="font-semibold text-gray-600">
                      {crewMap[entry.crewId] ?? entry.crewId}
                    </TableCell>
                    <TableCell className="font-semibold text-gray-600">{entry.period}</TableCell>
                    <TableCell className="font-semibold">{formatCLP(entry.totalAmount)}</TableCell>
                    <TableCell>
                      <Badge className={status.className}>{status.label}</Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-8 cursor-pointer"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <IconDots className="size-4 text-gray-500" />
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
                                setConfirmAction({
                                  id: entry.id,
                                  status: "approved",
                                  label: "aprobar",
                                });
                              }}
                            >
                              Aprobar
                            </DropdownMenuItem>
                          )}
                          {entry.status === "approved" && (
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
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>

          {/* Summary */}
          <div className="flex justify-end mt-4">
            <div className="text-right">
              <p className="text-sm text-gray-500 font-semibold">Total general</p>
              <p className="text-2xl font-semibold">{formatCLP(totalAmount)}</p>
            </div>
          </div>
        </>
      )}

      {/* Detail Panel */}
      {selectedEntry && (
        <div className="mt-8">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold">Detalle del informe</h2>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSelectedEntry(null)}
              className="cursor-pointer"
            >
              Cerrar detalle
            </Button>
          </div>

          <Card>
            <CardContent className="pt-4">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                <div>
                  <p className="text-xs text-gray-500 font-semibold">Proyecto</p>
                  <p className="text-sm font-semibold">
                    {projectMap[selectedEntry.projectId] ?? selectedEntry.projectId}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 font-semibold">Cuadrilla</p>
                  <p className="text-sm font-semibold">
                    {crewMap[selectedEntry.crewId] ?? selectedEntry.crewId}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 font-semibold">Período</p>
                  <p className="text-sm font-semibold">{selectedEntry.period}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 font-semibold">Estado</p>
                  <Badge className={STATUS_CONFIG[selectedEntry.status]?.className ?? ""}>
                    {STATUS_CONFIG[selectedEntry.status]?.label ?? selectedEntry.status}
                  </Badge>
                </div>
              </div>

              <Table>
                <TableHeader>
                  <TableRow className="bg-gris rounded-xl">
                    <TableHead>Variable</TableHead>
                    <TableHead>Cantidad</TableHead>
                    <TableHead>Costo unit.</TableHead>
                    <TableHead className="text-right">Subtotal</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {selectedEntry.items.map((item) => (
                    <TableRow
                      key={item.variableId}
                      className="bg-white hover:bg-gray-100/50 transition-colors"
                    >
                      <TableCell className="font-semibold">{item.variableName}</TableCell>
                      <TableCell className="font-semibold text-gray-600">{item.quantity}</TableCell>
                      <TableCell className="font-semibold text-gray-600">
                        {formatCLP(item.unitCost)}
                      </TableCell>
                      <TableCell className="text-right font-semibold">
                        {formatCLP(item.subtotal)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              <div className="flex justify-end mt-4 pt-4 border-t border-gray-200">
                <div className="text-right">
                  <p className="text-sm text-gray-500 font-semibold">Total</p>
                  <p className="text-2xl font-semibold">{formatCLP(selectedEntry.totalAmount)}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Status change confirmation dialog */}
      <Dialog
        open={confirmAction !== null}
        onOpenChange={(open) => !open && setConfirmAction(null)}
      >
        <DialogContent className="max-w-[28rem]">
          <DialogHeader>
            <DialogTitle className="text-lg font-semibold">Confirmar acción</DialogTitle>
            <DialogDescription className="text-sm text-gray-500">
              ¿Estás seguro de {confirmAction?.label} este informe? Esta acción no se puede
              deshacer.
            </DialogDescription>
          </DialogHeader>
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
    </div>
  );
}
