"use client";

import type { WorkType } from "@premade/types";
import { Button } from "@premade/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@premade/ui/components/dropdown-menu";
import { Input } from "@premade/ui/components/input";
import { IconDots } from "@tabler/icons-react";
import { useState } from "react";

interface Props {
  workTypes: WorkType[];
  prodByWorkType: Map<string, number>;
  m2ByWorkType: Map<string, number>;
  loading: boolean;
  onUpdateRate: (id: string, name: string, rate: number) => Promise<void>;
  onEdit: (wt: WorkType) => void;
  onDelete: (wt: WorkType) => void;
  onCreate: () => void;
}

export function WorkTypesTab({
  workTypes,
  prodByWorkType,
  m2ByWorkType,
  loading,
  onUpdateRate,
  onEdit,
  onDelete,
  onCreate,
}: Props) {
  const [editingRateId, setEditingRateId] = useState<string | null>(null);
  const [editingRateValue, setEditingRateValue] = useState("");
  const [savingRate, setSavingRate] = useState(false);

  async function handleSaveRate(wt: WorkType) {
    const rate = Number(editingRateValue);
    if (Number.isNaN(rate) || rate <= 0) {
      setEditingRateId(null);
      return;
    }
    setSavingRate(true);
    await onUpdateRate(wt.id, wt.name, rate);
    setSavingRate(false);
    setEditingRateId(null);
  }

  if (loading) {
    return (
      <div className="pt-4 space-y-2">
        <div className="h-5 w-40 bg-gray-100 rounded animate-pulse" />
        <div className="h-5 w-36 bg-gray-100 rounded animate-pulse" />
      </div>
    );
  }

  return (
    <div className="pt-4 space-y-6">
      {workTypes.length === 0 ? (
        <p className="text-sm text-gray-400 mb-3">No hay tipos de trabajo</p>
      ) : (
        <div className="space-y-2 mb-3 max-w-lg mx-auto">
          {workTypes.map((wt) => {
            const qty = prodByWorkType.get(wt.id) ?? 0;
            const m2 = Math.round((m2ByWorkType.get(wt.id) ?? 0) * 10) / 10;
            const isEditing = editingRateId === wt.id;

            return (
              <div
                key={wt.id}
                className="flex items-center justify-between group rounded-lg border border-gray-200 px-4 py-3"
              >
                <div className="flex flex-col gap-0.5 min-w-0">
                  <span className="text-sm font-medium text-gray-800">{wt.name}</span>
                  {qty > 0 && (
                    <span className="text-xs font-medium text-gray-400">
                      {qty} componentes{m2 > 0 ? ` · ${m2.toLocaleString("es-CL")} m²` : ""}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  {isEditing ? (
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-medium text-gray-500">$</span>
                      <Input
                        variant="gris"
                        type="number"
                        min={1}
                        step="any"
                        className="w-24 text-sm"
                        value={editingRateValue}
                        onChange={(e) => setEditingRateValue(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") handleSaveRate(wt);
                          if (e.key === "Escape") setEditingRateId(null);
                        }}
                        onBlur={() => handleSaveRate(wt)}
                        disabled={savingRate}
                        autoFocus
                      />
                      <span className="text-xs font-medium text-gray-500">/m²</span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingRateId(wt.id);
                        setEditingRateValue(wt.ratePerM2 ? String(wt.ratePerM2) : "");
                      }}
                      className="text-xs font-medium px-2 py-1 rounded-md transition-colors cursor-pointer hover:bg-gris"
                    >
                      {wt.ratePerM2 ? (
                        <span className="text-gray-600">
                          ${wt.ratePerM2.toLocaleString("es-CL")}/m²
                        </span>
                      ) : (
                        <span className="text-amber-500">Sin tarifa — click para agregar</span>
                      )}
                    </button>
                  )}
                  {qty > 0 && (
                    <div className="hidden md:flex rounded-full bg-gris px-2.5 py-1">
                      <span className="text-xs font-medium text-gray-600">{qty}</span>
                    </div>
                  )}
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Acciones de tipo de trabajo"
                        className="size-7 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                      >
                        <IconDots className="size-4 text-gray-400" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem className="cursor-pointer" onClick={() => onEdit(wt)}>
                        Editar
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        className="cursor-pointer text-red-600"
                        onClick={() => onDelete(wt)}
                      >
                        Eliminar
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>
            );
          })}
        </div>
      )}
      <button
        type="button"
        onClick={onCreate}
        className="text-sm font-medium text-blue-600 hover:text-blue-700 hover:underline cursor-pointer"
      >
        Crear más +
      </button>
    </div>
  );
}
