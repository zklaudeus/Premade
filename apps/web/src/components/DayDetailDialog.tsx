"use client";

import { useDispatchStore } from "@/stores/dispatch-store";
import { useProductionStore } from "@/stores/production-store";
import { useWorkTypeStore } from "@/stores/work-type-store";
import type { DispatchEntry, ProductionEntry } from "@premade/types";
import { Button } from "@premade/ui/components/button";
import { Input } from "@premade/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@premade/ui/components/select";
import {
  IconBuildingFactory2,
  IconCheck,
  IconPlus,
  IconTrash,
  IconTruckDelivery,
  IconX,
} from "@tabler/icons-react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { Loader2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { AnimatedDialog } from "./AnimatedDialog";

interface DayDetailDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  date: Date;
  prodEntries: ProductionEntry[];
  dispEntries: DispatchEntry[];
  projectMap: Map<string, string>;
  productMap: Map<string, string>;
  variableMap: Map<string, string>;
  variableCodeMap: Map<string, string>;
  crewMap: Map<string, string>;
  workTypeMap: Map<string, string>;
  onAddEntry: () => void;
  onEntriesChanged: () => void;
  originRect?: DOMRect | null;
}

type EntryItem =
  | { kind: "production"; entry: ProductionEntry }
  | { kind: "dispatch"; entry: DispatchEntry };

export function DayDetailDialog({
  open,
  onOpenChange,
  date,
  prodEntries,
  dispEntries,
  projectMap,
  productMap,
  variableMap,
  variableCodeMap,
  crewMap,
  workTypeMap,
  onAddEntry,
  onEntriesChanged,
  originRect,
}: DayDetailDialogProps) {
  const dateStr = format(date, "yyyy-MM-dd");
  const dateLabel = format(date, "EEEE d 'de' MMMM", { locale: es });
  // Capitalize first letter
  const dateLabelFormatted = dateLabel.charAt(0).toUpperCase() + dateLabel.slice(1);

  const dayProd = useMemo(
    () => prodEntries.filter((e) => e.date === dateStr),
    [prodEntries, dateStr]
  );
  const dayDisp = useMemo(
    () => dispEntries.filter((e) => e.date === dateStr),
    [dispEntries, dateStr]
  );

  const items: EntryItem[] = useMemo(() => {
    const list: EntryItem[] = [
      ...dayProd.map((entry) => ({ kind: "production" as const, entry })),
      ...dayDisp.map((entry) => ({ kind: "dispatch" as const, entry })),
    ];
    return list;
  }, [dayProd, dayDisp]);

  const totalProd = dayProd.reduce((s, e) => s + e.quantity, 0);
  const totalDisp = dayDisp.reduce((s, e) => s + e.quantity, 0);

  return (
    <AnimatedDialog open={open} onOpenChange={onOpenChange} originRect={originRect}>
      <div className="max-h-[85vh] overflow-hidden flex flex-col">
        <div className="px-6 pt-6 pb-3">
          <h2 className="text-lg font-medium leading-none tracking-tight">{dateLabelFormatted}</h2>
          <p className="text-sm text-gray-500 font-medium mt-1.5">
            {totalProd > 0 && (
              <span className="inline-flex items-center gap-1 mr-3">
                <IconBuildingFactory2 className="size-3.5 text-purple-500" strokeWidth={1.8} />{" "}
                {totalProd} producidos
              </span>
            )}
            {totalDisp > 0 && (
              <span className="inline-flex items-center gap-1">
                <IconTruckDelivery className="size-3.5 text-sky-500" strokeWidth={1.8} />{" "}
                {totalDisp} despachados
              </span>
            )}
            {totalProd === 0 && totalDisp === 0 && "Sin registros"}
          </p>
        </div>

        {/* Add entry button */}
        <div className="px-6 pb-3">
          <Button onClick={onAddEntry} className="w-full cursor-pointer" variant="outline">
            <IconPlus className="size-4" />
            Registrar producción o despacho
          </Button>
        </div>

        {/* Entries list */}
        <div className="px-6 pb-6 overflow-y-auto max-h-[50vh] hide-scrollbar">
          {items.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-8">No hay registros este día</p>
          ) : (
            <div className="space-y-1">
              {items.map((item) => (
                <EntryRow
                  key={item.entry.id}
                  item={item}
                  projectMap={projectMap}
                  productMap={productMap}
                  variableMap={variableMap}
                  variableCodeMap={variableCodeMap}
                  crewMap={crewMap}
                  workTypeMap={workTypeMap}
                  onChanged={onEntriesChanged}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </AnimatedDialog>
  );
}

// ─── Single Entry Row ─────────────────────────────────────────

function EntryRow({
  item,
  projectMap,
  productMap,
  variableMap,
  variableCodeMap,
  crewMap,
  workTypeMap,
  onChanged,
}: {
  item: EntryItem;
  projectMap: Map<string, string>;
  productMap: Map<string, string>;
  variableMap: Map<string, string>;
  variableCodeMap: Map<string, string>;
  crewMap: Map<string, string>;
  workTypeMap: Map<string, string>;
  onChanged: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const isProd = item.kind === "production";
  const entry = item.entry;

  const projectName = projectMap.get(entry.projectId) ?? "—";
  const productName = productMap.get(entry.productId) ?? "—";
  const variableName = variableMap.get(entry.variableId) ?? "—";
  const variableCode = variableCodeMap.get(entry.variableId) ?? "";
  const crewName = isProd ? (crewMap.get((entry as ProductionEntry).crewId) ?? "—") : null;

  return (
    <div className="rounded-xl border border-gray-200 overflow-hidden transition-all">
      {/* Collapsed row */}
      <button
        type="button"
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-gray-50 transition-colors cursor-pointer text-left"
      >
        {isProd ? (
          <IconBuildingFactory2 className="size-4 text-purple-500 shrink-0" strokeWidth={1.8} />
        ) : (
          <IconTruckDelivery className="size-4 text-sky-500 shrink-0" strokeWidth={1.8} />
        )}
        <span className="text-sm font-medium text-gray-600 truncate flex-1">
          {variableName}
          {variableCode && <span className="text-gray-400 ml-1">{variableCode}</span>}
        </span>
        <span className="text-sm font-medium tabular-nums">{entry.quantity}</span>
      </button>

      {/* Expanded detail */}
      {expanded && (
        <ExpandedDetail
          item={item}
          projectName={projectName}
          productName={productName}
          variableName={variableName}
          variableCode={variableCode}
          crewName={crewName}
          workTypeMap={workTypeMap}
          onChanged={onChanged}
          onCollapse={() => setExpanded(false)}
        />
      )}
    </div>
  );
}

// ─── Expanded Detail + Edit ──────────────────────────────────

function ExpandedDetail({
  item,
  projectName,
  productName,
  variableName,
  variableCode,
  crewName,
  workTypeMap,
  onChanged,
  onCollapse,
}: {
  item: EntryItem;
  projectName: string;
  productName: string;
  variableName: string;
  variableCode: string;
  crewName: string | null;
  workTypeMap: Map<string, string>;
  onChanged: () => void;
  onCollapse: () => void;
}) {
  const { updateEntry: updateProd, deleteEntry: deleteProd } = useProductionStore();
  const { updateEntry: updateDisp, deleteEntry: deleteDisp } = useDispatchStore();
  const { workTypes, fetchWorkTypes } = useWorkTypeStore();

  const isProd = item.kind === "production";
  const entry = item.entry;
  const prodEntry = isProd ? (entry as ProductionEntry) : null;
  const dispEntry = !isProd ? (entry as DispatchEntry) : null;

  const workTypeName = prodEntry ? (workTypeMap.get(prodEntry.workTypeId) ?? "—") : null;

  const [editing, setEditing] = useState(false);
  const [editQty, setEditQty] = useState(String(entry.quantity));
  const [editWorkTypeId, setEditWorkTypeId] = useState(prodEntry?.workTypeId ?? "");
  const [editGuideNumber, setEditGuideNumber] = useState(dispEntry?.guideNumber ?? "");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (editing && isProd && workTypes.length === 0) fetchWorkTypes();
  }, [editing, isProd, workTypes.length, fetchWorkTypes]);

  async function handleSave() {
    const qty = Number.parseInt(editQty, 10);
    if (!qty || qty <= 0) return;

    setIsSubmitting(true);
    let success: boolean;
    if (isProd) {
      const updates: { quantity: number; workTypeId?: string } = { quantity: qty };
      if (editWorkTypeId && editWorkTypeId !== prodEntry?.workTypeId) {
        updates.workTypeId = editWorkTypeId;
      }
      success = await updateProd(entry.id, updates);
    } else {
      success = await updateDisp(entry.id, {
        quantity: qty,
        guideNumber: editGuideNumber || undefined,
      });
    }
    setIsSubmitting(false);

    if (success) {
      setEditing(false);
      onChanged();
    }
  }

  async function handleDelete() {
    setIsSubmitting(true);
    const success = isProd ? await deleteProd(entry.id) : await deleteDisp(entry.id);
    setIsSubmitting(false);

    if (success) {
      onCollapse();
      onChanged();
    }
  }

  return (
    <div className="border-t border-gray-100 bg-gray-50/50 px-3 py-3 space-y-2.5">
      {/* Info rows */}
      <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
        <div>
          <span className="font-medium text-gray-500">Proyecto</span>
          <p className="font-medium text-gray-900 truncate">{projectName}</p>
        </div>
        <div>
          <span className="font-medium text-gray-500">Tipología</span>
          <p className="font-medium text-gray-900 truncate">{productName}</p>
        </div>
        <div>
          <span className="font-medium text-gray-500">Componente</span>
          <p className="font-medium text-gray-900 truncate">
            {variableName}
            {variableCode && <span className="text-gray-400 ml-1">{variableCode}</span>}
          </p>
        </div>
        {crewName && (
          <div>
            <span className="font-medium text-gray-500">Cuadrilla</span>
            <p className="font-medium text-gray-900 truncate">{crewName}</p>
          </div>
        )}
        {workTypeName && (
          <div>
            <span className="font-medium text-gray-500">Tipo trabajo</span>
            <p className="font-medium text-gray-900 truncate">{workTypeName}</p>
          </div>
        )}
        {!isProd && (item.entry as DispatchEntry).dispatchMode && (
          <div>
            <span className="font-medium text-gray-500">Modo</span>
            <p className="font-medium text-gray-900">
              {(item.entry as DispatchEntry).dispatchMode === "complete"
                ? "Casa completa"
                : "Componentes"}
            </p>
          </div>
        )}
        {!isProd && (item.entry as DispatchEntry).housesDispatched && (
          <div>
            <span className="font-medium text-gray-500">Casas</span>
            <p className="font-medium text-gray-900">
              {(item.entry as DispatchEntry).housesDispatched}
            </p>
          </div>
        )}
        {dispEntry && (
          <div>
            <span className="font-medium text-gray-500">N° Guía</span>
            <p className="font-medium text-gray-900">{dispEntry.guideNumber || "—"}</p>
          </div>
        )}
      </div>

      {/* Edit mode */}
      {editing ? (
        <div className="space-y-2">
          {isProd && workTypes.length > 0 && (
            <Select value={editWorkTypeId} onValueChange={setEditWorkTypeId}>
              <SelectTrigger variant="gris" className="h-8 text-xs">
                <SelectValue placeholder="Tipo de trabajo" />
              </SelectTrigger>
              <SelectContent>
                {workTypes.map((wt) => (
                  <SelectItem key={wt.id} value={wt.id}>
                    {wt.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <div className="flex items-center gap-2">
            <Input
              variant="gris"
              type="number"
              step={1}
              min={1}
              value={editQty}
              onChange={(e) => setEditQty(e.target.value)}
              onWheel={(e) => e.currentTarget.blur()}
              className="w-24 text-center text-sm"
              autoFocus
            />
            <Button
              size="icon"
              variant="ghost"
              className="size-7 cursor-pointer"
              aria-label="Guardar cambios"
              disabled={isSubmitting}
              onClick={handleSave}
            >
              {isSubmitting ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <IconCheck className="size-3.5 text-green-600" />
              )}
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="size-7 cursor-pointer"
              aria-label="Cancelar edición"
              onClick={() => {
                setEditing(false);
                setEditQty(String(entry.quantity));
                setEditWorkTypeId(prodEntry?.workTypeId ?? "");
                setEditGuideNumber(dispEntry?.guideNumber ?? "");
              }}
            >
              <IconX className="size-3.5 text-gray-400" />
            </Button>
          </div>
          {dispEntry && (
            <Input
              variant="gris"
              placeholder="N° Guía"
              value={editGuideNumber}
              onChange={(e) => setEditGuideNumber(e.target.value)}
              className="w-32 text-sm"
            />
          )}
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className="h-7 text-xs font-medium cursor-pointer"
            onClick={() => setEditing(true)}
          >
            Editar
          </Button>
          {confirmDelete ? (
            <div className="flex items-center gap-1 ml-auto">
              <span className="text-xs font-medium text-red-600">¿Eliminar?</span>
              <Button
                size="icon"
                variant="ghost"
                className="size-7 cursor-pointer"
                aria-label="Confirmar eliminación"
                disabled={isSubmitting}
                onClick={handleDelete}
              >
                {isSubmitting ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <IconCheck className="size-3.5 text-red-600" />
                )}
              </Button>
              <Button
                size="icon"
                variant="ghost"
                className="size-7 cursor-pointer"
                aria-label="Cancelar eliminación"
                onClick={() => setConfirmDelete(false)}
              >
                <IconX className="size-3.5 text-gray-400" />
              </Button>
            </div>
          ) : (
            <Button
              size="icon"
              variant="ghost"
              className="size-7 ml-auto cursor-pointer"
              aria-label="Eliminar registro"
              onClick={() => setConfirmDelete(true)}
            >
              <IconTrash className="size-3.5 text-gray-400 hover:text-red-500 transition-colors" />
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
