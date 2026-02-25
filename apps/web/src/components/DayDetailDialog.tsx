"use client";

import { useDispatchStore } from "@/stores/dispatch-store";
import { useProductionStore } from "@/stores/production-store";
import type { DispatchEntry, ProductionEntry } from "@premade/types";
import { Button } from "@premade/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@premade/ui/components/dialog";
import { Input } from "@premade/ui/components/input";
import { IconCheck, IconHammer, IconPlus, IconTrash, IconTruck, IconX } from "@tabler/icons-react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { Loader2 } from "lucide-react";
import { useMemo, useState } from "react";

interface DayDetailDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  date: Date;
  prodEntries: ProductionEntry[];
  dispEntries: DispatchEntry[];
  /** Maps for display names */
  projectMap: Map<string, string>;
  productMap: Map<string, string>;
  variableMap: Map<string, string>;
  crewMap: Map<string, string>;
  onAddEntry: () => void;
  onEntriesChanged: () => void;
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
  crewMap,
  onAddEntry,
  onEntriesChanged,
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
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[28rem] p-0 gap-0 overflow-hidden max-h-[85vh]">
        <DialogHeader className="px-6 pt-6 pb-3">
          <DialogTitle className="text-lg font-semibold">{dateLabelFormatted}</DialogTitle>
          <DialogDescription className="text-sm text-gray-500">
            {totalProd > 0 && (
              <span className="inline-flex items-center gap-1 mr-3">
                <img src="/produccion.png" alt="Producción" className="size-3.5" /> {totalProd}{" "}
                producidos
              </span>
            )}
            {totalDisp > 0 && (
              <span className="inline-flex items-center gap-1">
                <img src="/despacho.png" alt="Despacho" className="size-3.5" /> {totalDisp}{" "}
                despachados
              </span>
            )}
            {totalProd === 0 && totalDisp === 0 && "Sin registros"}
          </DialogDescription>
        </DialogHeader>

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
                  crewMap={crewMap}
                  onChanged={onEntriesChanged}
                />
              ))}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ─── Single Entry Row ─────────────────────────────────────────

function EntryRow({
  item,
  projectMap,
  productMap,
  variableMap,
  crewMap,
  onChanged,
}: {
  item: EntryItem;
  projectMap: Map<string, string>;
  productMap: Map<string, string>;
  variableMap: Map<string, string>;
  crewMap: Map<string, string>;
  onChanged: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const isProd = item.kind === "production";
  const entry = item.entry;

  const projectName = projectMap.get(entry.projectId) ?? "—";
  const productName = productMap.get(entry.productId) ?? "—";
  const variableName = variableMap.get(entry.variableId) ?? "—";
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
          <IconHammer className="size-4 text-blue-500 shrink-0" />
        ) : (
          <IconTruck className="size-4 text-amber-500 shrink-0" />
        )}
        <span className="text-sm font-semibold text-gray-600 truncate flex-1">{variableName}</span>
        <span className="text-sm font-semibold tabular-nums">{entry.quantity}</span>
      </button>

      {/* Expanded detail */}
      {expanded && (
        <ExpandedDetail
          item={item}
          projectName={projectName}
          productName={productName}
          variableName={variableName}
          crewName={crewName}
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
  crewName,
  onChanged,
  onCollapse,
}: {
  item: EntryItem;
  projectName: string;
  productName: string;
  variableName: string;
  crewName: string | null;
  onChanged: () => void;
  onCollapse: () => void;
}) {
  const { updateEntry: updateProd, deleteEntry: deleteProd } = useProductionStore();
  const { updateEntry: updateDisp, deleteEntry: deleteDisp } = useDispatchStore();

  const isProd = item.kind === "production";
  const entry = item.entry;

  const dispEntry = !isProd ? (entry as DispatchEntry) : null;

  const [editing, setEditing] = useState(false);
  const [editQty, setEditQty] = useState(String(entry.quantity));
  const [editGuideNumber, setEditGuideNumber] = useState(dispEntry?.guideNumber ?? "");
  const [editInvoiced, setEditInvoiced] = useState(dispEntry?.invoiced ?? false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  async function handleSave() {
    const qty = Number.parseInt(editQty, 10);
    if (!qty || qty <= 0) return;

    setIsSubmitting(true);
    const success = isProd
      ? await updateProd(entry.id, { quantity: qty })
      : await updateDisp(entry.id, {
          quantity: qty,
          guideNumber: editGuideNumber || undefined,
          invoiced: editInvoiced,
        });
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
          <span className="font-semibold text-gray-500">Proyecto</span>
          <p className="font-semibold text-gray-900 truncate">{projectName}</p>
        </div>
        <div>
          <span className="font-semibold text-gray-500">Tipología</span>
          <p className="font-semibold text-gray-900 truncate">{productName}</p>
        </div>
        <div>
          <span className="font-semibold text-gray-500">Componente</span>
          <p className="font-semibold text-gray-900 truncate">{variableName}</p>
        </div>
        {crewName && (
          <div>
            <span className="font-semibold text-gray-500">Cuadrilla</span>
            <p className="font-semibold text-gray-900 truncate">{crewName}</p>
          </div>
        )}
        {!isProd && (item.entry as DispatchEntry).dispatchMode && (
          <div>
            <span className="font-semibold text-gray-500">Modo</span>
            <p className="font-semibold text-gray-900">
              {(item.entry as DispatchEntry).dispatchMode === "complete"
                ? "Casa completa"
                : "Componentes"}
            </p>
          </div>
        )}
        {!isProd && (item.entry as DispatchEntry).housesDispatched && (
          <div>
            <span className="font-semibold text-gray-500">Casas</span>
            <p className="font-semibold text-gray-900">
              {(item.entry as DispatchEntry).housesDispatched}
            </p>
          </div>
        )}
        {dispEntry && (
          <div>
            <span className="font-semibold text-gray-500">N° Guía</span>
            <p className="font-semibold text-gray-900">{dispEntry.guideNumber || "—"}</p>
          </div>
        )}
        {dispEntry && (
          <div>
            <span className="font-semibold text-gray-500">Facturado</span>
            <p className="font-semibold text-gray-900">
              <span
                className={`text-xs font-semibold px-2 py-0.5 rounded-full ${dispEntry.invoiced ? "bg-green-50 text-green-700" : "bg-gray-100 text-gray-500"}`}
              >
                {dispEntry.invoiced ? "Sí" : "No"}
              </span>
            </p>
          </div>
        )}
      </div>

      {/* Quantity edit + dispatch fields */}
      {editing ? (
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Input
              variant="gris"
              type="number"
              min={1}
              value={editQty}
              onChange={(e) => setEditQty(e.target.value)}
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
                setEditGuideNumber(dispEntry?.guideNumber ?? "");
                setEditInvoiced(dispEntry?.invoiced ?? false);
              }}
            >
              <IconX className="size-3.5 text-gray-400" />
            </Button>
          </div>
          {dispEntry && (
            <div className="flex items-center gap-3">
              <Input
                variant="gris"
                placeholder="N° Guía"
                value={editGuideNumber}
                onChange={(e) => setEditGuideNumber(e.target.value)}
                className="w-32 text-sm"
              />
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editInvoiced}
                  onChange={(e) => setEditInvoiced(e.target.checked)}
                  className="size-3.5 rounded border-gray-300 accent-black cursor-pointer"
                />
                <span className="text-xs font-semibold text-gray-600">Facturado</span>
              </label>
            </div>
          )}
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className="h-7 text-xs font-semibold cursor-pointer"
            onClick={() => setEditing(true)}
          >
            Editar cantidad
          </Button>
          {confirmDelete ? (
            <div className="flex items-center gap-1 ml-auto">
              <span className="text-xs font-semibold text-red-600">¿Eliminar?</span>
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
