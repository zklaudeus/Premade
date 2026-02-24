"use client";

import { useWorkTypeStore } from "@/stores/work-type-store";
import type { WorkType } from "@premade/types";
import { Button } from "@premade/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@premade/ui/components/dialog";
import { Input } from "@premade/ui/components/input";
import { Label } from "@premade/ui/components/label";
import { Loader2 } from "lucide-react";
import { useEffect, useState } from "react";

export function WorkTypeDialog({
  open,
  onOpenChange,
  workType,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workType: WorkType | null;
}) {
  const { createWorkType, updateWorkType } = useWorkTypeStore();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [name, setName] = useState("");
  const [ratePerM2, setRatePerM2] = useState("");
  const isEditing = workType !== null;

  // biome-ignore lint/correctness/useExhaustiveDependencies: open triggers form reset
  useEffect(() => {
    if (workType) {
      setName(workType.name);
      setRatePerM2(workType.ratePerM2 ? String(workType.ratePerM2) : "");
    } else {
      setName("");
      setRatePerM2("");
    }
  }, [workType, open]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setIsSubmitting(true);
    const rate = Number(ratePerM2);
    const success = isEditing
      ? await updateWorkType({ id: workType.id, name, ratePerM2: rate })
      : await createWorkType({ name, ratePerM2: rate });
    setIsSubmitting(false);
    if (success) onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[28rem]">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold">
            {isEditing ? "Editar tipo de trabajo" : "Crear tipo de trabajo"}
          </DialogTitle>
          <DialogDescription className="text-sm text-gray-500">
            {isEditing
              ? "Modifica el tipo de trabajo y su tarifa"
              : "Agrega un nuevo tipo de trabajo con su tarifa por m²"}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600">Nombre</Label>
              <Input
                variant="gris"
                placeholder="Ej: Recubrimiento"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600">Tarifa por m² (CLP)</Label>
              <Input
                variant="gris"
                type="number"
                min={1}
                step={1}
                placeholder="Ej: 3500"
                value={ratePerM2}
                onChange={(e) => setRatePerM2(e.target.value)}
                required
              />
              <p className="text-xs text-gray-400">Se usa para calcular el pago a las cuadrillas</p>
            </div>
          </div>
          <DialogFooter className="mt-6">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="cursor-pointer"
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={isSubmitting} className="cursor-pointer">
              {isSubmitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" /> Guardando...
                </>
              ) : isEditing ? (
                "Guardar"
              ) : (
                "Crear"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
