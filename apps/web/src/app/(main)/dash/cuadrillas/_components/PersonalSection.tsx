"use client";

import { DeleteConfirmDialog } from "@/components/DeleteConfirmDialog";
import type { Crew, Worker } from "@premade/types";
import { Button } from "@premade/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@premade/ui/components/dropdown-menu";
import { IconDots, IconUser } from "@tabler/icons-react";
import { useMemo, useState } from "react";
import { CreateWorkerDialog } from "./CreateWorkerDialog";
import { CrewKanbanColumn } from "./CrewKanbanColumn";

interface PersonalSectionProps {
  crews: Crew[];
  workers: Worker[];
  workersLoading: boolean;
  onCreateWorker: (data: { name: string; rut?: string }) => Promise<boolean>;
  onUpdateWorker: (data: {
    id: string;
    name?: string;
    rut?: string;
    status?: "active" | "inactive";
  }) => Promise<boolean>;
  onDeleteWorker: (id: string) => Promise<boolean>;
  onAddMember: (crewId: string, workerId: string) => void;
  onRemoveMember: (crewId: string, workerId: string) => void;
}

export function PersonalSection({
  crews,
  workers,
  workersLoading,
  onCreateWorker,
  onUpdateWorker,
  onDeleteWorker: _onDeleteWorker,
  onAddMember,
  onRemoveMember,
}: PersonalSectionProps) {
  const [createOpen, setCreateOpen] = useState(false);
  const [deactivateTarget, setDeactivateTarget] = useState<Worker | null>(null);

  const activeWorkers = useMemo(() => workers.filter((w) => w.status === "active"), [workers]);
  const activeCrews = useMemo(() => crews.filter((c) => c.status === "active"), [crews]);

  // Workers not assigned to any crew
  const unassignedWorkers = useMemo(() => {
    const assignedIds = new Set<string>();
    for (const crew of activeCrews) {
      for (const m of crew.members ?? []) {
        if (!m.endDate) assignedIds.add(m.workerId);
      }
    }
    return activeWorkers.filter((w) => !assignedIds.has(w.id));
  }, [activeWorkers, activeCrews]);

  if (workersLoading) {
    return (
      <div className="space-y-3 pt-4">
        <div className="h-5 w-40 bg-gray-100 rounded animate-pulse" />
        <div className="h-24 w-full bg-gray-100 rounded-xl animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-3xl font-bold">Personal</h2>
        <Button onClick={() => setCreateOpen(true)} className="cursor-pointer">
          + Agregar persona
        </Button>
      </div>

      {/* Workers pill list */}
      {activeWorkers.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {activeWorkers.map((w) => {
            const isUnassigned = unassignedWorkers.some((u) => u.id === w.id);
            return (
              <div
                key={w.id}
                className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                  isUnassigned
                    ? "bg-amber-50 text-amber-700 border border-amber-200"
                    : "bg-gris text-gray-600"
                }`}
              >
                <IconUser className="size-3" />
                <span>{w.name}</span>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button type="button" className="ml-0.5 cursor-pointer hover:text-gray-900">
                      <IconDots className="size-3" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem
                      className="cursor-pointer text-red-600 focus:text-red-600"
                      onClick={() => setDeactivateTarget(w)}
                    >
                      Desactivar
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            );
          })}
        </div>
      )}

      {activeWorkers.length === 0 && (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <div className="rounded-full bg-gris p-4 mb-4">
            <IconUser className="size-8 text-gray-400" />
          </div>
          <h3 className="text-lg font-medium mb-1">Sin trabajadores</h3>
          <p className="text-sm text-gray-500 mb-6 max-w-[20rem]">
            Agrega trabajadores para asignarlos a cuadrillas
          </p>
          <Button onClick={() => setCreateOpen(true)} className="cursor-pointer">
            Agregar persona
          </Button>
        </div>
      )}

      {/* Kanban columns */}
      {activeCrews.length > 0 && activeWorkers.length > 0 && (
        <div className="overflow-x-auto pb-2 -mx-1 px-1">
          <div className="flex gap-3" style={{ minWidth: "min-content" }}>
            {activeCrews.map((crew) => (
              <CrewKanbanColumn
                key={crew.id}
                crew={crew}
                workers={activeWorkers}
                onAddMember={onAddMember}
                onRemoveMember={onRemoveMember}
              />
            ))}
          </div>
        </div>
      )}

      {/* Dialogs */}
      <CreateWorkerDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        onCreate={onCreateWorker}
      />

      <DeleteConfirmDialog
        open={!!deactivateTarget}
        onOpenChange={(o) => !o && setDeactivateTarget(null)}
        title="Desactivar trabajador"
        description={`¿Desactivar a ${deactivateTarget?.name}? Se quitará de todas las cuadrillas activas. Los registros de producción históricos se mantienen intactos.`}
        onConfirm={async () => {
          if (!deactivateTarget) return;
          await onUpdateWorker({ id: deactivateTarget.id, status: "inactive" });
          setDeactivateTarget(null);
        }}
      />
    </div>
  );
}
