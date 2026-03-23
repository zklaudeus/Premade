"use client";

import { formatDateShort } from "@/lib/format";
import type { Crew, ProductionEntry, WorkType } from "@premade/types";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@premade/ui/components/select";
import { Loader2 } from "lucide-react";
import { useState } from "react";

interface EditProductionDialogProps {
  entry: ProductionEntry | null;
  onClose: () => void;
  productMap: Record<string, string>;
  variableMap: Record<string, string>;
  variableCodeMap: Record<string, string>;
  workTypes: WorkType[];
  crews: Crew[];
  onSave: (
    id: string,
    updates: { quantity: number; workTypeId?: string; crewId?: string; notes?: string }
  ) => Promise<boolean>;
  onSuccess: () => void;
}

export function EditProductionDialog({
  entry,
  onClose,
  productMap,
  variableMap,
  variableCodeMap,
  workTypes,
  crews,
  onSave,
  onSuccess,
}: EditProductionDialogProps) {
  const [qty, setQty] = useState(entry ? String(entry.quantity) : "");
  const [workTypeId, setWorkTypeId] = useState(entry?.workTypeId ?? "");
  const [crewId, setCrewId] = useState(entry?.crewId ?? "");
  const [notes, setNotes] = useState(entry?.notes ?? "");
  const [submitting, setSubmitting] = useState(false);

  async function handleSave() {
    if (!entry) return;
    const q = Number.parseInt(qty, 10);
    if (Number.isNaN(q) || q <= 0) return;
    setSubmitting(true);
    const updates: { quantity: number; workTypeId?: string; crewId?: string; notes?: string } = {
      quantity: q,
      notes,
    };
    if (workTypeId && workTypeId !== entry.workTypeId) updates.workTypeId = workTypeId;
    if (crewId && crewId !== entry.crewId) updates.crewId = crewId;
    const success = await onSave(entry.id, updates);
    setSubmitting(false);
    if (success) {
      onClose();
      onSuccess();
    }
  }

  return (
    <Dialog open={!!entry} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-[24rem]">
        <DialogHeader>
          <DialogTitle className="text-lg font-medium">Editar producción</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          {entry && (
            <div className="bg-gris rounded-xl px-3 py-2">
              <p className="text-xs font-medium text-gray-500">
                {productMap[entry.productId] ?? "—"} / {variableMap[entry.variableId] ?? "—"}
                {variableCodeMap[entry.variableId] && (
                  <span className="text-gray-400 ml-1">{variableCodeMap[entry.variableId]}</span>
                )}
              </p>
              <p className="text-xs text-gray-400">{formatDateShort(entry.date)}</p>
            </div>
          )}
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-gray-600">Tipo de trabajo</Label>
            <Select value={workTypeId} onValueChange={setWorkTypeId}>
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
            <Select value={crewId} onValueChange={setCrewId}>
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
              step={1}
              min={1}
              value={qty}
              onChange={(e) => setQty(e.target.value)}
              onWheel={(e) => e.currentTarget.blur()}
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-gray-600">Notas</Label>
            <Input
              variant="gris"
              placeholder="Notas opcionales"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} className="cursor-pointer">
            Cancelar
          </Button>
          <Button onClick={handleSave} disabled={submitting} className="cursor-pointer">
            {submitting ? <Loader2 className="size-4 animate-spin" /> : "Guardar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
