"use client";

import { DeleteConfirmDialog } from "@/components/DeleteConfirmDialog";
import type { Crew, Worker } from "@premade/types";
import { useMemo, useState } from "react";
import { AddWorkerPopover } from "./AddWorkerPopover";
import { WorkerCard } from "./WorkerCard";

interface CrewKanbanColumnProps {
  crew: Crew;
  workers: Worker[];
  onAddMember: (crewId: string, workerId: string) => void;
  onRemoveMember: (crewId: string, workerId: string) => void;
}

export function CrewKanbanColumn({
  crew,
  workers,
  onAddMember,
  onRemoveMember,
}: CrewKanbanColumnProps) {
  const [removingMember, setRemovingMember] = useState<{ id: string; name: string } | null>(null);

  const workerMap = useMemo(() => {
    const m = new Map<string, Worker>();
    for (const w of workers) m.set(w.id, w);
    return m;
  }, [workers]);

  const activeMembers = useMemo(() => {
    return (crew.members ?? [])
      .filter((m) => !m.endDate)
      .map((m) => ({ ...m, name: workerMap.get(m.workerId)?.name ?? "Desconocido" }));
  }, [crew.members, workerMap]);

  const activeMemberIds = useMemo(
    () => new Set(activeMembers.map((m) => m.workerId)),
    [activeMembers]
  );

  const availableWorkers = useMemo(
    () => workers.filter((w) => w.status === "active" && !activeMemberIds.has(w.id)),
    [workers, activeMemberIds]
  );

  return (
    <>
      <div className="min-w-55 w-65 shrink-0 rounded-xl bg-gris p-3 flex flex-col gap-2">
        {/* Header */}
        <span className="text-sm font-medium text-gray-800 truncate">{crew.name}</span>

        {/* Member cards */}
        <div className="space-y-1.5 flex-1">
          {activeMembers.length === 0 && (
            <p className="text-xs text-gray-400 font-medium text-center py-4">Sin miembros</p>
          )}
          {activeMembers.map((m) => (
            <WorkerCard
              key={m.workerId}
              workerName={m.name}
              onRemove={() => setRemovingMember({ id: m.workerId, name: m.name })}
            />
          ))}
        </div>

        {/* Add button */}
        <div className="pt-1 border-t border-gray-200/60">
          <AddWorkerPopover
            availableWorkers={availableWorkers}
            onAdd={(workerId) => onAddMember(crew.id, workerId)}
          />
        </div>
      </div>

      <DeleteConfirmDialog
        open={!!removingMember}
        onOpenChange={(o) => !o && setRemovingMember(null)}
        title="Quitar de cuadrilla"
        description={`¿Quitar a ${removingMember?.name} de ${crew.name}?`}
        onConfirm={async () => {
          if (!removingMember) return;
          await onRemoveMember(crew.id, removingMember.id);
          setRemovingMember(null);
        }}
      />
    </>
  );
}
