"use client";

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
import { Loader2 } from "lucide-react";
import { useState } from "react";

interface EditDispatchDialogProps {
  entry: DispatchEntry | null;
  onClose: () => void;
  productMap: Record<string, string>;
  variableMap: Record<string, string>;
  variableCodeMap: Record<string, string>;
  onSave: (
    id: string,
    updates: { date: string; quantity: number; destination: string; guideNumber: string }
  ) => Promise<boolean>;
  onSuccess: () => void;
}

export function EditDispatchDialog({
  entry,
  onClose,
  productMap,
  variableMap,
  variableCodeMap,
  onSave,
  onSuccess,
}: EditDispatchDialogProps) {
  const [date, setDate] = useState(entry?.date ?? "");
  const [qty, setQty] = useState(entry ? String(entry.quantity) : "");
  const [dest, setDest] = useState(entry?.destination ?? "");
  const [guide, setGuide] = useState(entry?.guideNumber ?? "");
  const [submitting, setSubmitting] = useState(false);

  async function handleSave() {
    if (!entry) return;
    const q = Number.parseInt(qty, 10);
    if (Number.isNaN(q) || q <= 0) return;
    setSubmitting(true);
    const success = await onSave(entry.id, {
      date,
      quantity: q,
      destination: dest,
      guideNumber: guide,
    });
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
          <DialogTitle className="text-lg font-medium">Editar despacho</DialogTitle>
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
    
            </div>
          )}
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-gray-600">Fecha</Label>
            <Input
              variant="gris"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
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
            <Label className="text-xs font-medium text-gray-600">Destino</Label>
            <Input
              variant="gris"
              placeholder="Destino"
              value={dest}
              onChange={(e) => setDest(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-gray-600">N° Guía</Label>
            <Input
              variant="gris"
              placeholder="N° Guía"
              value={guide}
              onChange={(e) => setGuide(e.target.value)}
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
