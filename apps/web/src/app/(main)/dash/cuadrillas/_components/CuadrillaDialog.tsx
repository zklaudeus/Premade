"use client";

import { DeleteConfirmDialog } from "@/components/DeleteConfirmDialog";
import { useCrewStore } from "@/stores/crew-store";
import type { Crew, Worker } from "@premade/types";
import { Button } from "@premade/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@premade/ui/components/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@premade/ui/components/dropdown-menu";
import { Input } from "@premade/ui/components/input";
import { Label } from "@premade/ui/components/label";
import { IconPlus, IconX } from "@tabler/icons-react";
import { Loader2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

interface CuadrillaDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  crew: Crew | null;
  workers: Worker[];
  onAddMember: (crewId: string, workerId: string) => Promise<void>;
  onRemoveMember: (crewId: string, workerId: string) => Promise<void>;
}

export function CuadrillaDialog({
  open,
  onOpenChange,
  crew,
  workers,
  onAddMember,
  onRemoveMember,
}: CuadrillaDialogProps) {
  const { createCrew, updateCrew } = useCrewStore();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [name, setName] = useState("");
  const [removingMember, setRemovingMember] = useState<{ id: string; name: string } | null>(null);

  const isEditing = crew !== null;

  // biome-ignore lint/correctness/useExhaustiveDependencies: open triggers form reset
  useEffect(() => {
    if (crew) {
      setName(crew.name);
    } else {
      setName("");
    }
  }, [crew, open]);

  const workerMap = useMemo(() => {
    const m = new Map<string, Worker>();
    for (const w of workers) m.set(w.id, w);
    return m;
  }, [workers]);

  const activeMembers = useMemo(() => {
    if (!crew) return [];
    return (crew.members ?? [])
      .filter((m) => !m.endDate)
      .map((m) => ({
        workerId: m.workerId,
        name: workerMap.get(m.workerId)?.name ?? "Desconocido",
      }));
  }, [crew, workerMap]);

  const activeMemberIds = useMemo(
    () => new Set(activeMembers.map((m) => m.workerId)),
    [activeMembers]
  );

  const availableWorkers = useMemo(
    () => workers.filter((w) => w.status === "active" && !activeMemberIds.has(w.id)),
    [workers, activeMemberIds]
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setIsSubmitting(true);

    let success = false;

    if (isEditing) {
      success = await updateCrew({ id: crew.id, name });
    } else {
      success = await createCrew({ name });
    }

    setIsSubmitting(false);
    if (success) {
      onOpenChange(false);
    }
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-[28rem]">
          <DialogHeader>
            <DialogTitle className="text-lg font-medium">
              {isEditing ? "Editar cuadrilla" : "Crear cuadrilla"}
            </DialogTitle>
            <DialogDescription className="text-sm text-gray-500">
              {isEditing
                ? "Modifica los datos y miembros de la cuadrilla"
                : "Agrega una nueva cuadrilla de trabajo"}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit}>
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-gray-600">Nombre de la cuadrilla</Label>
                <Input
                  variant="gris"
                  placeholder="Ej: Cuadrilla A"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>

              {/* Members section — only when editing */}
              {isEditing && (
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-gray-600">Integrantes</Label>
                  <div className="space-y-1.5">
                    {activeMembers.length === 0 && (
                      <p className="text-xs text-gray-400 font-medium py-2">Sin integrantes</p>
                    )}
                    {activeMembers.map((m) => (
                      <div
                        key={m.workerId}
                        className="flex items-center gap-2 rounded-lg bg-gris px-3 h-9"
                      >
                        <span className="text-sm font-medium text-gray-800 truncate flex-1">
                          {m.name}
                        </span>
                        <button
                          type="button"
                          onClick={() => setRemovingMember({ id: m.workerId, name: m.name })}
                          className="shrink-0 size-5 flex items-center justify-center rounded-full hover:bg-red-50 transition-colors cursor-pointer"
                        >
                          <IconX className="size-3 text-gray-400 hover:text-red-500" />
                        </button>
                      </div>
                    ))}

                    {/* Add member dropdown */}
                    {availableWorkers.length > 0 && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button
                            type="button"
                            className="flex items-center gap-1 text-xs font-medium text-gray-400 hover:text-gray-600 cursor-pointer transition-colors pt-1"
                          >
                            <IconPlus className="size-3.5" />
                            Agregar integrante
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent
                          className="w-48 max-h-[220px] overflow-y-auto"
                          align="start"
                        >
                          {availableWorkers.map((w) => (
                            <DropdownMenuItem
                              key={w.id}
                              onClick={() => onAddMember(crew.id, w.id)}
                              className="cursor-pointer text-sm font-medium"
                            >
                              {w.name}
                            </DropdownMenuItem>
                          ))}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </div>
                </div>
              )}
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

      <DeleteConfirmDialog
        open={!!removingMember}
        onOpenChange={(o) => !o && setRemovingMember(null)}
        title="Quitar integrante"
        description={`¿Quitar a ${removingMember?.name} de ${crew?.name ?? "la cuadrilla"}?`}
        onConfirm={async () => {
          if (!removingMember || !crew) return;
          await onRemoveMember(crew.id, removingMember.id);
          setRemovingMember(null);
        }}
      />
    </>
  );
}
