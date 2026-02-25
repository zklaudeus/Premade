"use client";

import { useProjectStore } from "@/stores/project-store";
import type { Project } from "@premade/types";
import { Button } from "@premade/ui/components/button";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@premade/ui/components/drawer";
import { Input } from "@premade/ui/components/input";
import { Label } from "@premade/ui/components/label";
import { Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

interface ProyectoDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  project: Project | null;
}

export function ProyectoDrawer({ open, onOpenChange, project }: ProyectoDrawerProps) {
  const { createProject, updateProject } = useProjectStore();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [client, setClient] = useState("");
  const [totalHouses, setTotalHouses] = useState("");
  const [purchaseOrderQty, setPurchaseOrderQty] = useState("");
  const [purchaseOrderPrice, setPurchaseOrderPrice] = useState("");
  const [startDate, setStartDate] = useState("");
  const [targetEndDate, setTargetEndDate] = useState("");

  const isEditing = project !== null;

  // biome-ignore lint/correctness/useExhaustiveDependencies: open triggers form reset
  useEffect(() => {
    if (project) {
      setName(project.name);
      setCode(project.code);
      setClient(project.client);
      setTotalHouses(project.totalHouses ? String(project.totalHouses) : "");
      setPurchaseOrderQty(project.purchaseOrderQty ? String(project.purchaseOrderQty) : "");
      setPurchaseOrderPrice(project.purchaseOrderPrice ? String(project.purchaseOrderPrice) : "");
      setStartDate(project.startDate);
      setTargetEndDate(project.targetEndDate);
    } else {
      setName("");
      setCode("");
      setClient("");
      setTotalHouses("");
      setPurchaseOrderQty("");
      setPurchaseOrderPrice("");
      setStartDate("");
      setTargetEndDate("");
    }
  }, [project, open]);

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

    let success: boolean = false;

    if (isEditing) {
      success = await updateProject({
        id: project.id,
        name: name.trim(),
        code: code.trim(),
        ...(client.trim() && { client: client.trim() }),
        ...(houses && { totalHouses: houses }),
        ...(poQty !== undefined && { purchaseOrderQty: poQty }),
        ...(poPrice !== undefined && { purchaseOrderPrice: poPrice }),
        ...(startDate && { startDate }),
        ...(targetEndDate && { targetEndDate }),
      });
    } else {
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
      success = projectId !== null;
    }

    setIsSubmitting(false);
    if (success) {
      onOpenChange(false);
    }
  }

  return (
    <Drawer direction="right" open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="h-full w-full max-w-[28rem] ml-auto">
        <DrawerHeader>
          <DrawerTitle className="text-lg font-semibold">
            {isEditing ? "Editar proyecto" : "Crear proyecto"}
          </DrawerTitle>
          <DrawerDescription className="text-sm text-gray-500">
            {isEditing ? "Modifica los datos del proyecto" : "Ingresa los datos del nuevo proyecto"}
          </DrawerDescription>
        </DrawerHeader>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1">
          <div className="px-4 space-y-4 overflow-y-auto hide-scrollbar flex-1">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600">Nombre del proyecto</Label>
              <Input
                variant="gris"
                placeholder="Ej: Casas Condominio Valparaíso"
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
              <Label className="text-xs font-semibold text-gray-600">
                Cliente <span className="text-gray-400">(opcional)</span>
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
                placeholder="Ej: 50"
                value={totalHouses}
                onChange={(e) => setTotalHouses(e.target.value)}
                min="1"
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

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600">
                Fecha de inicio <span className="text-gray-400">(opcional)</span>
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

          <DrawerFooter>
            <Button type="submit" disabled={isSubmitting} className="w-full cursor-pointer">
              {isSubmitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" /> Guardando...
                </>
              ) : isEditing ? (
                "Guardar cambios"
              ) : (
                "Crear proyecto"
              )}
            </Button>
            <DrawerClose asChild>
              <Button variant="outline" className="w-full cursor-pointer">
                Cancelar
              </Button>
            </DrawerClose>
          </DrawerFooter>
        </form>
      </DrawerContent>
    </Drawer>
  );
}
