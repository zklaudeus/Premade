"use client";

import { useVariableStore } from "@/stores/variable-store";
import { useWorkTypeStore } from "@/stores/work-type-store";
import type { Variable } from "@premade/types";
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
import { cn } from "@premade/ui/lib/utils";
import { Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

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
  const { workTypes, fetchWorkTypes } = useWorkTypeStore();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [requiredPerUnit, setRequiredPerUnit] = useState("");
  const [unit, setUnit] = useState("");
  const [selectedWorkTypeIds, setSelectedWorkTypeIds] = useState<string[]>([]);

  const isEditing = variable !== null;

  // Fetch work types when drawer opens
  useEffect(() => {
    if (open && workTypes.length === 0) fetchWorkTypes();
  }, [open, workTypes.length, fetchWorkTypes]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: open triggers form reset
  useEffect(() => {
    if (variable) {
      setName(variable.name);
      setCode(variable.code);
      setRequiredPerUnit(String(variable.requiredPerUnit));
      setUnit(variable.unit);
      setSelectedWorkTypeIds(variable.workTypeIds ?? []);
    } else {
      setName("");
      setCode("");
      setRequiredPerUnit("");
      setUnit("");
      setSelectedWorkTypeIds([]);
    }
  }, [variable, open]);

  function toggleWorkType(id: string) {
    setSelectedWorkTypeIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setIsSubmitting(true);

    const reqPerUnit = Number.parseFloat(requiredPerUnit);

    if (Number.isNaN(reqPerUnit) || reqPerUnit <= 0) {
      toast.error("El valor requerido por unidad debe ser mayor a 0");
      setIsSubmitting(false);
      return;
    }

    if (!isEditing && selectedWorkTypeIds.length === 0) {
      toast.error("Selecciona al menos un tipo de trabajo");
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
        unit,
        workTypeIds: selectedWorkTypeIds,
      });
    } else {
      success = await createVariable({
        projectId,
        productId,
        name,
        code,
        requiredPerUnit: reqPerUnit,
        unit,
        workTypeIds: selectedWorkTypeIds,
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
          <DrawerTitle className="text-lg font-medium">
            {isEditing ? "Editar componente" : "Crear componente"}
          </DrawerTitle>
          <DrawerDescription className="text-sm text-gray-500">
            {isEditing
              ? "Modifica los datos del componente"
              : "Ingresa los datos del nuevo componente"}
          </DrawerDescription>
        </DrawerHeader>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1">
          <div className="px-4 space-y-4 overflow-y-auto hide-scrollbar flex-1">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-gray-600">Nombre del componente</Label>
              <Input
                variant="gris"
                placeholder="Ej: Muro exterior"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-gray-600">Código</Label>
              <Input
                variant="gris"
                placeholder="Ej: PME-01"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-gray-600">Requerido por unidad</Label>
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
              <Label className="text-xs font-medium text-gray-600">Unidad de medida</Label>
              <Input
                variant="gris"
                placeholder="Ej: unidad, m², ml"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                required
              />
            </div>

            {/* Work Types — required for components */}
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-gray-600">Tipos de trabajo</Label>
              {workTypes.length === 0 ? (
                <p className="text-xs text-gray-400">No hay tipos de trabajo configurados</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {workTypes.map((wt) => {
                    const selected = selectedWorkTypeIds.includes(wt.id);
                    return (
                      <button
                        key={wt.id}
                        type="button"
                        onClick={() => toggleWorkType(wt.id)}
                        className={cn(
                          "px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer",
                          selected
                            ? "bg-gray-900 text-white"
                            : "bg-gris text-gray-600 hover:bg-gray-200",
                        )}
                      >
                        {wt.name}
                      </button>
                    );
                  })}
                </div>
              )}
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
                "Crear componente"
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
