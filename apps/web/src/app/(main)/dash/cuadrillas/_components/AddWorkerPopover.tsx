"use client";

import type { Worker } from "@premade/types";
import { Button } from "@premade/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@premade/ui/components/dropdown-menu";
import { IconPlus } from "@tabler/icons-react";

interface AddWorkerPopoverProps {
  /** Workers that can be added (not already active in this crew) */
  availableWorkers: Worker[];
  onAdd: (workerId: string) => void;
}

export function AddWorkerPopover({ availableWorkers, onAdd }: AddWorkerPopoverProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="h-7 gap-1 text-xs font-medium text-gray-400 hover:text-gray-600 cursor-pointer"
        >
          <IconPlus className="size-3.5" />
          Agregar
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        className="w-48 max-h-[220px] overflow-y-auto eliminar-scrollbar"
        align="start"
      >
        {availableWorkers.length === 0 ? (
          <div className="px-2 py-3 text-xs text-gray-400 font-medium text-center">
            Sin trabajadores disponibles
          </div>
        ) : (
          availableWorkers.map((w) => (
            <DropdownMenuItem
              key={w.id}
              onClick={() => onAdd(w.id)}
              className="cursor-pointer text-sm font-medium"
            >
              {w.name}
            </DropdownMenuItem>
          ))
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
