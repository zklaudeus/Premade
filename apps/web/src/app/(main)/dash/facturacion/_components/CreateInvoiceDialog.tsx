"use client";

import { formatCLP } from "@/lib/format";
import type { DispatchEntry } from "@premade/types";
import { Button } from "@premade/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@premade/ui/components/dialog";
import { Input } from "@premade/ui/components/input";
import { Label } from "@premade/ui/components/label";
import { Switch } from "@premade/ui/components/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@premade/ui/components/table";
import { format } from "date-fns";
import { Loader2 } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

interface CreateInvoiceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  groupedByGuide: Map<string, DispatchEntry[]>;
  projectMap: Record<string, string>;
  variableMap: Record<string, { name: string; price: number }>;
  projects: Array<{ id: string; client?: string; name: string }>;
  onCreateInvoice: (payload: {
    projectId: string;
    invoiceNumber: string;
    date: string;
    clientName: string;
    dispatchEntryIds: string[];
    paid: boolean;
  }) => Promise<boolean>;
  onSuccess: () => void;
}

export function CreateInvoiceDialog({
  open,
  onOpenChange,
  groupedByGuide,
  projectMap,
  variableMap,
  projects,
  onCreateInvoice,
  onSuccess,
}: CreateInvoiceDialogProps) {
  const [formNumber, setFormNumber] = useState("");
  const [formPaid, setFormPaid] = useState(false);
  const [selectedGuides, setSelectedGuides] = useState<Set<string>>(new Set());
  const [isSubmitting, setIsSubmitting] = useState(false);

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

  function handleClose() {
    onOpenChange(false);
    setFormNumber("");
    setFormPaid(false);
    setSelectedGuides(new Set());
  }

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
    const success = await onCreateInvoice({
      projectId: derivedProjectId,
      invoiceNumber: formNumber.trim(),
      date: format(new Date(), "yyyy-MM-dd"),
      clientName: proj?.client ?? proj?.name ?? "",
      dispatchEntryIds: entryIds,
      paid: formPaid,
    });
    setIsSubmitting(false);
    if (success) {
      handleClose();
      onSuccess();
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && handleClose()}>
      <DialogContent className="max-w-[36rem] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-lg font-medium">Crear factura</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="flex items-center gap-4">
            <div className="flex-1 space-y-1.5">
              <Label className="text-xs font-medium text-gray-600">N° Factura</Label>
              <Input
                variant="gris"
                placeholder="Ej: F-001"
                value={formNumber}
                onChange={(e) => setFormNumber(e.target.value)}
              />
            </div>
            <div className="flex items-center gap-2 pt-5">
              <Switch
                id="paid-switch"
                checked={formPaid}
                onCheckedChange={setFormPaid}
                className="cursor-pointer"
              />
              <Label
                htmlFor="paid-switch"
                className="text-sm font-medium text-gray-600 cursor-pointer"
              >
                Pagada
              </Label>
            </div>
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
                        <TableCell className="font-medium text-right">{formatCLP(total)}</TableCell>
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
          <Button variant="outline" onClick={handleClose} className="cursor-pointer">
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
  );
}
