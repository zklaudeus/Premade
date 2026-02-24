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
import { Loader2 } from "lucide-react";
import { useState } from "react";

export function DeleteWorkTypeDialog({
  open,
  onOpenChange,
  workType,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workType: WorkType | null;
}) {
  const { deleteWorkType } = useWorkTypeStore();
  const [isDeleting, setIsDeleting] = useState(false);

  async function handleDelete() {
    if (!workType) return;
    setIsDeleting(true);
    const success = await deleteWorkType(workType.id);
    setIsDeleting(false);
    if (success) onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[28rem]">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold">Eliminar tipo de trabajo</DialogTitle>
          <DialogDescription className="text-sm text-gray-500">
            ¿Eliminar <span className="font-semibold text-gray-900">{workType?.name}</span>? No se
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
                <Loader2 className="size-4 animate-spin" /> Eliminando...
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
