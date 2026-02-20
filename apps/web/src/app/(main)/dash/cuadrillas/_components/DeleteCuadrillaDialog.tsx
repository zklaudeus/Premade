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
import { Loader2 } from "lucide-react";
import { useState } from "react";

interface DeleteCuadrillaDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  crew: Crew | null;
}

export function DeleteCuadrillaDialog({ open, onOpenChange, crew }: DeleteCuadrillaDialogProps) {
  const { deleteCrew } = useCrewStore();
  const [isDeleting, setIsDeleting] = useState(false);

  async function handleDelete() {
    if (!crew) return;
    setIsDeleting(true);
    const success = await deleteCrew(crew.id);
    setIsDeleting(false);
    if (success) {
      onOpenChange(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[28rem]">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold">Eliminar cuadrilla</DialogTitle>
          <DialogDescription className="text-sm text-gray-500">
            ¿Estás seguro de que deseas eliminar la cuadrilla{" "}
            <span className="font-semibold text-gray-900">{crew?.name}</span>? Esta acción no se
            puede deshacer.
          </DialogDescription>
        </DialogHeader>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} className="cursor-pointer">
            Cancelar
          </Button>
          <Button
            variant="destructive"
            onClick={handleDelete}
            disabled={isDeleting}
            className="cursor-pointer"
          >
            {isDeleting ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Eliminando...
              </>
            ) : (
              "Eliminar"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
