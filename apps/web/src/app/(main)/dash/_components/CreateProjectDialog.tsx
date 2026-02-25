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
import { useRouter } from "next/navigation";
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
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [client, setClient] = useState("");
  const [totalHouses, setTotalHouses] = useState("");
  const [purchaseOrderQty, setPurchaseOrderQty] = useState("");
  const [purchaseOrderPrice, setPurchaseOrderPrice] = useState("");
  const [startDate, setStartDate] = useState("");
  const [targetEndDate, setTargetEndDate] = useState("");

  useEffect(() => {
    if (!open) {
      setName("");
      setCode("");
      setClient("");
      setTotalHouses("");
      setPurchaseOrderQty("");
      setPurchaseOrderPrice("");
      setStartDate("");
      setTargetEndDate("");
    }
  }, [open]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setIsSubmitting(true);

    if (!name.trim() || !code.trim()) {
      toast.error("Nombre y código son obligatorios");
      setIsSubmitting(false);
      return;
    }

    const houses = totalHouses ? Number.parseInt(totalHouses, 10) : undefined;
    if (totalHouses && (Number.isNaN(houses) || (houses !== undefined && houses <= 0))) {
      toast.error("Ingresa un número de casas válido");
      setIsSubmitting(false);
      return;
    }
    const poQty = purchaseOrderQty ? Number.parseInt(purchaseOrderQty, 10) : undefined;
    if (purchaseOrderQty && (Number.isNaN(poQty) || (poQty !== undefined && poQty < 0))) {
      toast.error("Ingresa una cantidad de OC válida");
      setIsSubmitting(false);
      return;
    }
    const poPrice = purchaseOrderPrice ? Number.parseInt(purchaseOrderPrice, 10) : undefined;
    if (purchaseOrderPrice && (Number.isNaN(poPrice) || (poPrice !== undefined && poPrice < 0))) {
      toast.error("Ingresa un precio de OC válido");
      setIsSubmitting(false);
      return;
    }
    if (startDate && targetEndDate && targetEndDate < startDate) {
      toast.error("La fecha objetivo debe ser posterior a la fecha de inicio");
      setIsSubmitting(false);
      return;
    }

    const projectId = await createProject({
      name: name.trim(),
      code: code.trim(),
      ...(client.trim() && { client: client.trim() }),
      ...(houses && { totalHouses: houses }),
      ...(poQty !== undefined && { purchaseOrderQty: poQty }),
      ...(poPrice !== undefined && { purchaseOrderPrice: poPrice }),
      ...(startDate && { startDate }),
      ...(targetEndDate && { targetEndDate }),
    });
    setIsSubmitting(false);
    if (projectId) {
      onOpenChange(false);
      router.push(`/dash/proyectos/${projectId}`);
    }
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
              <Label className="text-xs font-semibold text-gray-600">Nombre de obra</Label>
              <Input
                variant="gris"
                placeholder="Ej: Casas Valparaíso"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600">Código presupuesto</Label>
              <Input
                variant="gris"
                placeholder="Ej: CVP-01"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600">
                Nombre cliente <span className="text-gray-400">(opcional)</span>
              </Label>
              <Input
                variant="gris"
                placeholder="Ej: Constructora Norte"
                value={client}
                onChange={(e) => setClient(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600">
                Total de casas <span className="text-gray-400">(opcional)</span>
              </Label>
              <Input
                variant="gris"
                type="number"
                min={1}
                placeholder="Ej: 50"
                value={totalHouses}
                onChange={(e) => setTotalHouses(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-gray-600">
                  Cantidad OC <span className="text-gray-400">(opcional)</span>
                </Label>
                <Input
                  variant="gris"
                  type="number"
                  min={0}
                  placeholder="Ej: 100"
                  value={purchaseOrderQty}
                  onChange={(e) => setPurchaseOrderQty(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-gray-600">
                  Precio OC <span className="text-gray-400">(opcional)</span>
                </Label>
                <Input
                  variant="gris"
                  type="number"
                  min={0}
                  placeholder="Ej: 5000000"
                  value={purchaseOrderPrice}
                  onChange={(e) => setPurchaseOrderPrice(e.target.value)}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-gray-600">
                  Fecha inicio <span className="text-gray-400">(opcional)</span>
                </Label>
                <Input
                  variant="gris"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-gray-600">
                  Fecha objetivo <span className="text-gray-400">(opcional)</span>
                </Label>
                <Input
                  variant="gris"
                  type="date"
                  value={targetEndDate}
                  onChange={(e) => setTargetEndDate(e.target.value)}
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
