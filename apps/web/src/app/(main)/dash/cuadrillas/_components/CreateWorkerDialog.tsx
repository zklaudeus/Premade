"use client";

import type { CreateWorkerRequest } from "@premade/types";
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
import { IconLoader2 } from "@tabler/icons-react";
import { useState } from "react";

interface CreateWorkerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreate: (data: CreateWorkerRequest) => Promise<boolean>;
}

export function CreateWorkerDialog({ open, onOpenChange, onCreate }: CreateWorkerDialogProps) {
  const [name, setName] = useState("");
  const [rut, setRut] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function reset() {
    setName("");
    setRut("");
  }

  async function handleSubmit() {
    if (!name.trim()) return;
    setSubmitting(true);
    const ok = await onCreate({ name: name.trim(), rut: rut.trim() || undefined });
    setSubmitting(false);
    if (ok) {
      reset();
      onOpenChange(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) reset();
        onOpenChange(o);
      }}
    >
      <DialogContent className="max-w-[24rem]">
        <DialogHeader>
          <DialogTitle className="text-lg font-medium">Agregar persona</DialogTitle>
          <DialogDescription className="text-sm text-gray-500">
            Crea un nuevo trabajador para asignar a cuadrillas
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-gray-600">Nombre</Label>
            <Input
              variant="gris"
              placeholder="Ej: Juan Pérez"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
              autoFocus
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-gray-600">RUT (opcional)</Label>
            <Input
              variant="gris"
              placeholder="Ej: 12.345.678-9"
              value={rut}
              onChange={(e) => setRut(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} className="cursor-pointer">
            Cancelar
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={!name.trim() || submitting}
            className="cursor-pointer"
          >
            {submitting ? (
              <>
                <IconLoader2 className="size-4 animate-spin" /> Creando...
              </>
            ) : (
              "Crear"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
