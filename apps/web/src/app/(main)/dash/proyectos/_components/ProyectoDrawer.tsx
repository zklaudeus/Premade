"use client";

import { useEffect, useState } from "react";
import { useProjectStore } from "@/stores/project-store";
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
import type { Project } from "@premade/types";
import { Loader2 } from "lucide-react";

interface ProyectoDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  project: Project | null;
}

export function ProyectoDrawer({
  open,
  onOpenChange,
  project,
}: ProyectoDrawerProps) {
  const { createProject, updateProject } = useProjectStore();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [client, setClient] = useState("");
  const [totalHouses, setTotalHouses] = useState("");
  const [startDate, setStartDate] = useState("");
  const [targetEndDate, setTargetEndDate] = useState("");

  const isEditing = project !== null;

  useEffect(() => {
    if (project) {
      setName(project.name);
      setCode(project.code);
      setClient(project.client);
      setTotalHouses(String(project.totalHouses));
      setStartDate(project.startDate);
      setTargetEndDate(project.targetEndDate);
    } else {
      setName("");
      setCode("");
      setClient("");
      setTotalHouses("");
      setStartDate("");
      setTargetEndDate("");
    }
  }, [project, open]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setIsSubmitting(true);

    const houses = Number.parseInt(totalHouses, 10);
    if (Number.isNaN(houses) || houses <= 0) {
      setIsSubmitting(false);
      return;
    }

    let success = false;

    if (isEditing) {
      success = await updateProject({
        id: project.id,
        name,
        code,
        client,
        totalHouses: houses,
        startDate,
        targetEndDate,
      });
    } else {
      success = await createProject({
        name,
        code,
        client,
        totalHouses: houses,
        startDate,
        targetEndDate,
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
            {isEditing ? "Editar proyecto" : "Crear proyecto"}
          </DrawerTitle>
          <DrawerDescription className="text-sm text-gray-500">
            {isEditing
              ? "Modifica los datos del proyecto"
              : "Ingresa los datos del nuevo proyecto"}
          </DrawerDescription>
        </DrawerHeader>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1">
          <div className="px-4 space-y-4 overflow-y-auto hide-scrollbar flex-1">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600">
                Nombre del proyecto
              </Label>
              <Input
                variant="gris"
                placeholder="Ej: Casas Condominio Valparaíso"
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
                placeholder="Ej: CVP-01"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600">
                Cliente
              </Label>
              <Input
                variant="gris"
                placeholder="Ej: Constructora Norte"
                value={client}
                onChange={(e) => setClient(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600">
                Total de casas
              </Label>
              <Input
                variant="gris"
                type="number"
                placeholder="Ej: 50"
                value={totalHouses}
                onChange={(e) => setTotalHouses(e.target.value)}
                min="1"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600">
                Fecha de inicio
              </Label>
              <Input
                variant="gris"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600">
                Fecha objetivo
              </Label>
              <Input
                variant="gris"
                type="date"
                value={targetEndDate}
                onChange={(e) => setTargetEndDate(e.target.value)}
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
