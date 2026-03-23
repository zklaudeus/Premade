"use client";

import type { Worker } from "@premade/types";
import { Button } from "@premade/ui/components/button";
import { Popover, PopoverContent, PopoverTrigger } from "@premade/ui/components/popover";
import { IconPlus, IconSearch } from "@tabler/icons-react";
import { useRef, useState } from "react";

interface AddWorkerPopoverProps {
  /** Workers that can be added (not already active in this crew) */
  availableWorkers: Worker[];
  onAdd: (workerId: string) => void;
}

export function AddWorkerPopover({ availableWorkers, onAdd }: AddWorkerPopoverProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const filtered = availableWorkers.filter((w) =>
    w.name.toLowerCase().includes(search.toLowerCase())
  );

  function handleSelect(workerId: string) {
    onAdd(workerId);
    setOpen(false);
    setSearch("");
  }

  return (
    <Popover
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) setSearch("");
      }}
    >
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="h-7 gap-1 text-xs font-medium text-gray-400 hover:text-gray-600 cursor-pointer"
        >
          <IconPlus className="size-3.5" />
          Agregar
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="w-56 p-0"
        align="start"
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          inputRef.current?.focus();
        }}
      >
        <div className="flex items-center gap-2 border-b px-2.5 py-2">
          <IconSearch className="size-4 text-gray-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            placeholder="Buscar trabajador..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="flex-1 bg-transparent text-sm font-medium outline-none placeholder:text-gray-400"
          />
        </div>
        <div className="max-h-56 overflow-y-auto p-1">
          {availableWorkers.length === 0 ? (
            <p className="py-3 text-center text-xs text-gray-400 font-medium">
              Sin trabajadores disponibles
            </p>
          ) : filtered.length === 0 ? (
            <p className="py-3 text-center text-xs text-gray-400 font-medium">Sin resultados</p>
          ) : (
            filtered.map((w) => (
              <button
                key={w.id}
                type="button"
                onClick={() => handleSelect(w.id)}
                className="flex w-full items-center rounded-sm px-2 py-1.5 text-sm font-medium cursor-pointer hover:bg-accent transition-colors"
              >
                {w.name}
              </button>
            ))
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
