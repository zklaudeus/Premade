"use client";

import { useCrewStore } from "@/stores/crew-store";
import type { Crew } from "@premade/types";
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

interface CuadrillaDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  crew: Crew | null;
}

export function CuadrillaDialog({ open, onOpenChange, crew }: CuadrillaDialogProps) {
  const { createCrew, updateCrew } = useCrewStore();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [name, setName] = useState("");
  const [members, setMembers] = useState("");

  const isEditing = crew !== null;

  // biome-ignore lint/correctness/useExhaustiveDependencies: open triggers form reset
  useEffect(() => {
    if (crew) {
      setName(crew.name);
      setMembers(String(crew.members));
    } else {
      setName("");
      setMembers("");
    }
  }, [crew, open]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setIsSubmitting(true);

    const membersNum = Number.parseInt(members, 10);
    if (Number.isNaN(membersNum) || membersNum <= 0) {
      setIsSubmitting(false);
      return;
    }

    let success = false;

    if (isEditing) {
      success = await updateCrew({
        id: crew.id,
        name,
        members: membersNum,
      });
    } else {
      success = await createCrew({
        name,
        members: membersNum,
      });
    }

    setIsSubmitting(false);
    if (success) {
      onOpenChange(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[28rem]">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold">
            {isEditing ? "Editar cuadrilla" : "Crear cuadrilla"}
          </DialogTitle>
          <DialogDescription className="text-sm text-gray-500">
            {isEditing
              ? "Modifica los datos de la cuadrilla"
              : "Agrega una nueva cuadrilla de trabajo"}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit}>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600">Nombre de la cuadrilla</Label>
              <Input
                variant="gris"
                placeholder="Ej: Cuadrilla A"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600">Cantidad de miembros</Label>
              <Input
                variant="gris"
                type="number"
                min={1}
                placeholder="Ej: 8"
                value={members}
                onChange={(e) => setMembers(e.target.value)}
                required
              />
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
                  <Loader2 className="size-4 animate-spin" />
                  Guardando...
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
