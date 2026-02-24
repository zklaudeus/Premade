"use client";

import { useProjectStore } from "@/stores/project-store";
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
import { toast } from "sonner";

export function CreateProjectDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { createProject } = useProjectStore();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [client, setClient] = useState("");
  const [totalHouses, setTotalHouses] = useState("");
  const [startDate, setStartDate] = useState("");
  const [targetEndDate, setTargetEndDate] = useState("");

  useEffect(() => {
    if (!open) {
      setName("");
      setCode("");
      setClient("");
      setTotalHouses("");
      setStartDate("");
      setTargetEndDate("");
    }
  }, [open]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setIsSubmitting(true);
    const houses = Number.parseInt(totalHouses, 10);
    if (Number.isNaN(houses) || houses <= 0) {
      toast.error("Ingresa un número de casas válido");
      setIsSubmitting(false);
      return;
    }
    if (startDate && targetEndDate && targetEndDate < startDate) {
      toast.error("La fecha objetivo debe ser posterior a la fecha de inicio");
      setIsSubmitting(false);
      return;
    }
    const success = await createProject({
      name,
      code,
      client,
      totalHouses: houses,
      startDate,
      targetEndDate,
    });
    setIsSubmitting(false);
    if (success) onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[28rem]">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold">Crear proyecto</DialogTitle>
          <DialogDescription className="text-sm text-gray-500">
            Ingresa los datos del nuevo proyecto
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600">Nombre</Label>
              <Input
                variant="gris"
                placeholder="Ej: Casas Valparaíso"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600">Código</Label>
              <Input
                variant="gris"
                placeholder="Ej: CVP-01"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600">Cliente</Label>
              <Input
                variant="gris"
                placeholder="Ej: Constructora Norte"
                value={client}
                onChange={(e) => setClient(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600">Total de casas</Label>
              <Input
                variant="gris"
                type="number"
                min={1}
                placeholder="Ej: 50"
                value={totalHouses}
                onChange={(e) => setTotalHouses(e.target.value)}
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-gray-600">Fecha inicio</Label>
                <Input
                  variant="gris"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-gray-600">Fecha objetivo</Label>
                <Input
                  variant="gris"
                  type="date"
                  value={targetEndDate}
                  onChange={(e) => setTargetEndDate(e.target.value)}
                  required
                />
              </div>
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
                  <Loader2 className="size-4 animate-spin" /> Creando...
                </>
              ) : (
                "Crear proyecto"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
