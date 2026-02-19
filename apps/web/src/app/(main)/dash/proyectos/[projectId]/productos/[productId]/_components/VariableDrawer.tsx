"use client";

import { useEffect, useState } from "react";
import { useVariableStore } from "@/stores/variable-store";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@premade/ui/components/drawer";
import { Button } from "@premade/ui/components/button";
import { Input } from "@premade/ui/components/input";
import { Label } from "@premade/ui/components/label";
import type { Variable } from "@premade/types";
import { Loader2 } from "lucide-react";

interface VariableDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  variable: Variable | null;
  projectId: string;
  productId: string;
}

export function VariableDrawer({
  open,
  onOpenChange,
  variable,
  projectId,
  productId,
}: VariableDrawerProps) {
  const { createVariable, updateVariable } = useVariableStore();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [requiredPerUnit, setRequiredPerUnit] = useState("");
  const [unitCost, setUnitCost] = useState("");
  const [unit, setUnit] = useState("");

  const isEditing = variable !== null;

  useEffect(() => {
    if (variable) {
      setName(variable.name);
      setCode(variable.code);
      setRequiredPerUnit(String(variable.requiredPerUnit));
      setUnitCost(String(variable.unitCost));
      setUnit(variable.unit);
    } else {
      setName("");
      setCode("");
      setRequiredPerUnit("");
      setUnitCost("");
      setUnit("");
    }
  }, [variable, open]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setIsSubmitting(true);

    const reqPerUnit = Number.parseFloat(requiredPerUnit);
    const cost = Number.parseFloat(unitCost);

    if (Number.isNaN(reqPerUnit) || reqPerUnit <= 0) {
      setIsSubmitting(false);
      return;
    }
    if (Number.isNaN(cost) || cost < 0) {
      setIsSubmitting(false);
      return;
    }

    let success = false;

    if (isEditing) {
      success = await updateVariable({
        projectId,
        productId,
        variableId: variable.id,
        name,
        code,
        requiredPerUnit: reqPerUnit,
        unitCost: cost,
        unit,
      });
    } else {
      success = await createVariable({
        projectId,
        productId,
        name,
        code,
        requiredPerUnit: reqPerUnit,
        unitCost: cost,
        unit,
      });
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
            {isEditing ? "Editar variable" : "Crear variable"}
          </DrawerTitle>
          <DrawerDescription className="text-sm text-gray-500">
            {isEditing
              ? "Modifica los datos de la variable"
              : "Ingresa los datos del nuevo panel o componente"}
          </DrawerDescription>
        </DrawerHeader>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1">
          <div className="px-4 space-y-4 overflow-y-auto hide-scrollbar flex-1">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600">
                Nombre del panel
              </Label>
              <Input
                variant="gris"
                placeholder="Ej: Panel muro exterior"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600">
                Código
              </Label>
              <Input
                variant="gris"
                placeholder="Ej: PME-01"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600">
                Requerido por unidad
              </Label>
              <Input
                variant="gris"
                type="number"
                step="0.01"
                placeholder="Ej: 8"
                value={requiredPerUnit}
                onChange={(e) => setRequiredPerUnit(e.target.value)}
                min="0.01"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600">
                Costo unitario (CLP)
              </Label>
              <Input
                variant="gris"
                type="number"
                step="1"
                placeholder="Ej: 45000"
                value={unitCost}
                onChange={(e) => setUnitCost(e.target.value)}
                min="0"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600">
                Unidad de medida
              </Label>
              <Input
                variant="gris"
                placeholder="Ej: unidad, m², ml"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                required
              />
            </div>
          </div>

          <DrawerFooter>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="w-full cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" /> Guardando...
                </>
              ) : isEditing ? (
                "Guardar cambios"
              ) : (
                "Crear variable"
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
