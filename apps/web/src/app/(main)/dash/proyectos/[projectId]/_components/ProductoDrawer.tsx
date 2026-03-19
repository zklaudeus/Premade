"use client";

import { CLPInput } from "@/components/CLPInput";
import { DecimalInput } from "@/components/DecimalInput";
import { callFunction } from "@/lib/firebase/functions";
import { useProductStore } from "@/stores/product-store";
import { useVariableStore } from "@/stores/variable-store";
import { useWorkTypeStore } from "@/stores/work-type-store";
import type { Product, Variable } from "@premade/types";
import { Button } from "@premade/ui/components/button";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@premade/ui/components/drawer";
import { Input } from "@premade/ui/components/input";
import { Label } from "@premade/ui/components/label";
import { Separator } from "@premade/ui/components/separator";
import { IconCheck, IconChevronDown, IconPlus, IconTrash } from "@tabler/icons-react";
import { Loader2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

// ─── Local variable row (not yet saved) ───
interface VarRow {
  /** If it has a Firebase id, it already exists */
  id?: string;
  kind: "component" | "material";
  name: string;
  code: string;
  requiredPerUnit: string;
  m2: string;
  price: string;
  workTypeIds: string[];
  expanded: boolean;
  deleted?: boolean;
}

function emptyRow(kind: "component" | "material" = "component"): VarRow {
  return {
    kind,
    name: "",
    code: "",
    requiredPerUnit: "",
    m2: "",
    price: "",
    workTypeIds: [],
    expanded: true,
  };
}

function varToRow(v: Variable): VarRow {
  return {
    id: v.id,
    kind: v.kind ?? "component",
    name: v.name,
    code: v.code,
    requiredPerUnit: String(v.requiredPerUnit),
    m2: v.m2 ? String(v.m2) : "",
    price: v.price ? String(v.price) : "",
    workTypeIds: v.workTypeIds ?? [],
    expanded: false,
  };
}

// ─── Inline component item ───
function ComponentItem({
  row,
  index,
  allWorkTypes,
  onChange,
  onToggleWorkType,
  onCreateWorkType,
  onRemove,
  onToggle,
}: {
  row: VarRow;
  index: number;
  allWorkTypes: { id: string; name: string; ratePerM2: number }[];
  onChange: (index: number, field: keyof VarRow, value: string) => void;
  onToggleWorkType: (index: number, workTypeId: string) => void;
  onCreateWorkType: (index: number, name: string, ratePerM2: number) => Promise<void>;
  onRemove: (index: number) => void;
  onToggle: (index: number) => void;
}) {
  const [newWtName, setNewWtName] = useState("");
  const [newWtRate, setNewWtRate] = useState("");
  const [creatingWt, setCreatingWt] = useState(false);

  const selectedNames = row.workTypeIds
    .map((id) => allWorkTypes.find((w) => w.id === id)?.name)
    .filter(Boolean);

  async function handleCreateWorkType() {
    const trimmed = newWtName.trim();
    const rate = Number(newWtRate);
    if (!trimmed || !rate || rate <= 0 || creatingWt) return;
    // Check duplicate name
    if (allWorkTypes.some((w) => w.name.toLowerCase() === trimmed.toLowerCase())) {
      toast.error(`Ya existe un tipo de trabajo "${trimmed}"`);
      return;
    }
    setCreatingWt(true);
    await onCreateWorkType(index, trimmed, rate);
    setNewWtName("");
    setNewWtRate("");
    setCreatingWt(false);
  }

  return (
    <div className="rounded-xl bg-gris overflow-hidden">
      {/* Collapsed header — always visible */}
      <button
        type="button"
        onClick={() => onToggle(index)}
        className="w-full flex items-center justify-between px-3 py-2.5 hover:bg-gray-200/60 transition-colors cursor-pointer"
      >
        <span className="text-sm font-medium text-gray-800 truncate">
          {row.name || row.code || `Componente ${index + 1}`}
          {row.code && row.name ? <span className="text-gray-400 ml-2">{row.code}</span> : null}
        </span>
        <div className="flex items-center gap-1.5 shrink-0">
          {selectedNames.length > 0 && (
            <span className="text-xs font-medium text-gray-400">
              {selectedNames.length} tipo{selectedNames.length > 1 ? "s" : ""}
            </span>
          )}
          {row.requiredPerUnit && (
            <span className="text-xs font-medium text-gray-400">×{row.requiredPerUnit}</span>
          )}
          <IconChevronDown
            className={`size-4 text-gray-400 transition-transform ${row.expanded ? "rotate-180" : ""}`}
          />
        </div>
      </button>

      {/* Expanded form */}
      {row.expanded && (
        <div className="px-3 pb-3 space-y-3 border-t border-gray-200/60 pt-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs font-medium text-gray-600">Nombre</Label>
              <Input
                variant="gris"
                className="!bg-white"
                placeholder="Ej: Muro exterior"
                value={row.name}
                onChange={(e) => onChange(index, "name", e.target.value)}
                required
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-medium text-gray-600">Código</Label>
              <Input
                variant="gris"
                className="!bg-white"
                placeholder="Ej: ME-01"
                value={row.code}
                onChange={(e) => onChange(index, "code", e.target.value)}
                required
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs font-medium text-gray-600">Req/unidad</Label>
              <DecimalInput
                className="!bg-white"
                min="0.01"
                placeholder="10"
                value={row.requiredPerUnit}
                onChange={(val) => onChange(index, "requiredPerUnit", val)}
                required
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-medium text-gray-600">m² por unidad</Label>
              <DecimalInput
                className="!bg-white"
                min="0"
                placeholder="Ej: 12,5"
                value={row.m2}
                onChange={(val) => onChange(index, "m2", val)}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs font-medium text-gray-600">Precio por unidad</Label>
              <CLPInput
                value={row.price}
                onChange={(val) => onChange(index, "price", val)}
                placeholder="Ej: $85.000"
                min={0}
                className="!bg-white"
              />
            </div>
          </div>

          {/* Work types — chips + inline create */}
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-gray-600">Tipos de trabajo</Label>
            <div className="flex flex-wrap gap-2">
              {allWorkTypes.map((wt) => {
                const isSelected = row.workTypeIds.includes(wt.id);
                return (
                  <button
                    key={wt.id}
                    type="button"
                    onClick={() => onToggleWorkType(index, wt.id)}
                    className={`inline-flex items-center gap-2 pl-2.5 pr-3 py-2 rounded-full text-sm font-medium cursor-pointer transition-all duration-200 ${
                      isSelected
                        ? "bg-gray-900 text-white shadow-sm scale-[1.02]"
                        : "bg-white text-gray-500 hover:bg-gray-200 hover:text-gray-700"
                    }`}
                  >
                    <span
                      className={`inline-flex items-center justify-center rounded-full transition-all duration-200 ${
                        isSelected ? "size-4 bg-white/20" : "size-4 bg-gray-300/50"
                      }`}
                    >
                      <IconCheck
                        className={`transition-all duration-200 ${
                          isSelected
                            ? "size-3 text-white opacity-100 scale-100"
                            : "size-3 text-gray-400 opacity-0 scale-50"
                        }`}
                        stroke={3}
                      />
                    </span>
                    {wt.name}
                    {wt.ratePerM2 > 0 && (
                      <span className={isSelected ? "text-white/60" : "text-gray-400"}>
                        ${wt.ratePerM2.toLocaleString("es-CL")}/m²
                      </span>
                    )}
                  </button>
                );
              })}
              {/* Inline create — type name + rate + Enter */}
              <div className="flex items-center gap-2">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-white pl-2.5 pr-3 py-2">
                  <input
                    type="text"
                    value={newWtName}
                    onChange={(e) => setNewWtName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleCreateWorkType();
                      }
                    }}
                    placeholder="+ Nuevo tipo"
                    className="bg-transparent text-sm font-medium text-gray-600 placeholder:text-gray-400 outline-none min-w-[6rem] w-auto max-w-[12rem] transition-all"
                    disabled={creatingWt}
                  />
                </div>
                {newWtName.trim() && (
                  <>
                    <CLPInput
                      value={newWtRate}
                      onChange={setNewWtRate}
                      placeholder="$/m²"
                      min={1}
                      disabled={creatingWt}
                      className="!rounded-full !w-32 !bg-white"
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleCreateWorkType();
                        }
                      }}
                    />
                    <button
                      type="button"
                      onClick={handleCreateWorkType}
                      disabled={creatingWt || !newWtRate || Number(newWtRate) <= 0}
                      className="size-5 flex items-center justify-center rounded-full bg-gray-900 text-white cursor-pointer hover:bg-gray-700 transition-colors disabled:opacity-40"
                    >
                      <IconPlus className="size-3" />
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onRemove(index)}
            className="flex items-center gap-1 mt-6 text-xs font-medium text-red-500 hover:text-red-600 cursor-pointer transition-colors"
          >
            <IconTrash className="size-3.5" />
            Eliminar componente
          </button>
        </div>
      )}
    </div>
  );
}

// ─── Inline material item (simpler: no m², no work types) ───
function MaterialItem({
  row,
  index,
  onChange,
  onRemove,
  onToggle,
}: {
  row: VarRow;
  index: number;
  onChange: (index: number, field: keyof VarRow, value: string) => void;
  onRemove: (index: number) => void;
  onToggle: (index: number) => void;
}) {
  return (
    <div className="rounded-xl bg-gris overflow-hidden">
      <button
        type="button"
        onClick={() => onToggle(index)}
        className="w-full flex items-center justify-between px-3 py-2.5 hover:bg-gray-200/60 transition-colors cursor-pointer"
      >
        <span className="text-sm font-medium text-gray-800 truncate">
          {row.name || row.code || `Material ${index + 1}`}
          {row.code && row.name ? <span className="text-gray-400 ml-2">{row.code}</span> : null}
        </span>
        <div className="flex items-center gap-1.5 shrink-0">
          {row.requiredPerUnit && (
            <span className="text-xs font-medium text-gray-400">×{row.requiredPerUnit}</span>
          )}
          <IconChevronDown
            className={`size-4 text-gray-400 transition-transform ${row.expanded ? "rotate-180" : ""}`}
          />
        </div>
      </button>

      {row.expanded && (
        <div className="px-3 pb-3 space-y-3 border-t border-gray-200/60 pt-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs font-medium text-gray-600">Nombre</Label>
              <Input
                variant="gris"
                className="!bg-white"
                placeholder="Ej: Tornillos"
                value={row.name}
                onChange={(e) => onChange(index, "name", e.target.value)}
                required
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-medium text-gray-600">Código</Label>
              <Input
                variant="gris"
                className="!bg-white"
                placeholder="Ej: TOR-01"
                value={row.code}
                onChange={(e) => onChange(index, "code", e.target.value)}
                required
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs font-medium text-gray-600">Req/unidad</Label>
              <DecimalInput
                className="!bg-white"
                min="0.01"
                placeholder="10"
                value={row.requiredPerUnit}
                onChange={(val) => onChange(index, "requiredPerUnit", val)}
                required
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-medium text-gray-600">Precio por unidad</Label>
              <CLPInput
                value={row.price}
                onChange={(val) => onChange(index, "price", val)}
                placeholder="Ej: $1.500"
                min={0}
                className="!bg-white"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => onRemove(index)}
            className="flex items-center gap-1 mt-6 text-xs font-medium text-red-500 hover:text-red-600 cursor-pointer transition-colors"
          >
            <IconTrash className="size-3.5" />
            Eliminar material
          </button>
        </div>
      )}
    </div>
  );
}

// ─── Main Drawer ───

interface ProductoDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  product: Product | null;
  projectId: string;
  onSaved?: () => void;
  onUpdateProductVariables?: (productId: string, variables: Variable[]) => void;
}

export function ProductoDrawer({
  open,
  onOpenChange,
  product,
  projectId,
  onSaved,
  onUpdateProductVariables,
}: ProductoDrawerProps) {
  const { createProduct, updateProduct } = useProductStore();
  const { variables: existingVariables, fetchVariables } = useVariableStore();
  const { workTypes, fetchWorkTypes, createWorkType } = useWorkTypeStore();

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [quantity, setQuantity] = useState("");
  const [varRows, setVarRows] = useState<VarRow[]>([]);

  const isEditing = product !== null;

  const activeWorkTypes = workTypes.filter((w) => w.status === "active");

  // Load work types on mount
  useEffect(() => {
    if (workTypes.length === 0) {
      fetchWorkTypes();
    }
  }, [workTypes.length, fetchWorkTypes]);

  // Load existing vars when editing
  const loadVars = useCallback(async () => {
    if (product) {
      await fetchVariables(projectId, product.id);
    }
  }, [product, projectId, fetchVariables]);

  useEffect(() => {
    if (open) {
      if (product) {
        setName(product.name);
        setCode(product.code);
        setQuantity(String(product.quantity));
        loadVars();
      } else {
        setName("");
        setCode("");
        setQuantity("");
        setVarRows([emptyRow("component")]);
      }
    }
  }, [product, open, loadVars]);

  // Sync existing variables to rows when they load
  useEffect(() => {
    if (isEditing && existingVariables.length > 0) {
      setVarRows(existingVariables.map(varToRow));
    }
  }, [existingVariables, isEditing]);

  function handleVarChange(index: number, field: keyof VarRow, value: string) {
    setVarRows((prev) => prev.map((r, i) => (i === index ? { ...r, [field]: value } : r)));
  }

  function handleVarRemove(index: number) {
    setVarRows((prev) => {
      const row = prev[index];
      if (!row) return prev;
      // If it has an id (exists in Firebase), mark as deleted
      if (row.id) {
        return prev.map((r, i) => (i === index ? { ...r, deleted: true } : r));
      }
      // Otherwise just remove from array
      return prev.filter((_, i) => i !== index);
    });
  }

  function handleVarToggle(index: number) {
    setVarRows((prev) => prev.map((r, i) => (i === index ? { ...r, expanded: !r.expanded } : r)));
  }

  function addComponent() {
    setVarRows((prev) => [...prev, emptyRow("component")]);
  }

  function addMaterial() {
    setVarRows((prev) => [...prev, emptyRow("material")]);
  }

  function handleToggleWorkType(index: number, workTypeId: string) {
    setVarRows((prev) =>
      prev.map((r, i) => {
        if (i !== index) return r;
        const ids = r.workTypeIds.includes(workTypeId)
          ? r.workTypeIds.filter((id) => id !== workTypeId)
          : [...r.workTypeIds, workTypeId];
        return { ...r, workTypeIds: ids };
      })
    );
  }

  async function handleCreateWorkType(index: number, wtName: string, ratePerM2: number) {
    const success = await createWorkType({ name: wtName, ratePerM2 });
    if (success) {
      // Get the newly created work type id and auto-select it
      const { workTypes: updated } = useWorkTypeStore.getState();
      const created = updated.find((w) => w.name === wtName);
      if (created) {
        handleToggleWorkType(index, created.id);
      }
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setIsSubmitting(true);

    const qty = Number.parseInt(quantity, 10);
    if (Number.isNaN(qty) || qty <= 0) {
      setIsSubmitting(false);
      return;
    }

    let productId = product?.id ?? "";

    // 1. Save tipología
    if (isEditing) {
      const success = await updateProduct({
        projectId,
        productId,
        name,
        code,
        quantity: qty,
      });
      if (!success) {
        setIsSubmitting(false);
        return;
      }
    } else {
      const newId = await createProduct({
        projectId,
        name,
        code,
        quantity: qty,
      });
      if (!newId) {
        setIsSubmitting(false);
        return;
      }
      productId = newId;
    }

    // 2. Save components — create/update/delete (parallel, direct CF calls — one toast at the end)
    const activeRows = varRows.filter((r) => !r.deleted);
    const deletedRows = varRows.filter((r) => r.deleted && r.id);

    // Delete removed components in parallel
    await Promise.all(
      deletedRows
        .filter((row) => row.id)
        .map((row) =>
          callFunction("deleteVariableFn", { projectId, productId, variableId: row.id })
        )
    );

    // Create or update each component in parallel
    const results = await Promise.all(
      activeRows
        .filter((row) => {
          const reqPerUnit = Number.parseFloat(row.requiredPerUnit);
          return row.name && row.code && !Number.isNaN(reqPerUnit);
        })
        .map((row) => {
          const reqPerUnit = Number.parseFloat(row.requiredPerUnit);
          const m2Val = row.m2 ? Number.parseFloat(row.m2) : 0;
          const priceVal = row.price ? Number.parseFloat(row.price) : 0;
          const isMaterial = row.kind === "material";

          const base = {
            projectId,
            productId,
            kind: row.kind,
            name: row.name,
            code: row.code,
            requiredPerUnit: reqPerUnit,
            unit: "mt2",
            workTypeIds: isMaterial ? [] : row.workTypeIds,
            ...(isMaterial ? {} : m2Val > 0 ? { m2: m2Val } : {}),
            ...(priceVal > 0 ? { price: priceVal } : {}),
          };

          return row.id
            ? callFunction("updateVariableFn", { ...base, variableId: row.id })
            : callFunction("createVariableFn", base);
        })
    );

    // Only toast on variable errors (product toast already shown by the store)
    const firstError = results.find((r) => r.error);
    if (firstError?.error) {
      toast.error(firstError.error);
    }

    // Optimistic update — push saved variables to parent immediately
    if (onUpdateProductVariables) {
      const savedVars = results
        .filter((r) => r.data)
        .map((r) => r.data as Variable);
      onUpdateProductVariables(productId, savedVars);
    }

    setIsSubmitting(false);
    onSaved?.();
    onOpenChange(false);
  }

  const visibleComponents = varRows.filter((r) => !r.deleted && r.kind === "component");
  const visibleMaterials = varRows.filter((r) => !r.deleted && r.kind === "material");

  return (
    <Drawer direction="right" open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="h-full w-full max-w-[36rem] ml-auto">
        <DrawerHeader>
          <DrawerTitle className="text-lg font-semibold">
            {isEditing ? "Editar tipología" : "Crear tipología"}
          </DrawerTitle>
          <DrawerDescription className="text-sm text-gray-500">
            {isEditing
              ? "Modifica datos de la tipología, componentes y materiales"
              : "Crea una tipología y define sus componentes y materiales"}
          </DrawerDescription>
        </DrawerHeader>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
          <div className="px-4 space-y-4 overflow-y-auto hide-scrollbar flex-1">
            {/* ─── Tipología fields ─── */}
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-gray-600">Nombre de la tipología</Label>
              <Input
                variant="gris"
                placeholder="Ej: Valquiria"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-gray-600">Código</Label>
                <Input
                  variant="gris"
                  placeholder="Ej: VAL"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-gray-600">Cantidad</Label>
                <Input
                  variant="gris"
                  type="number"
                  step={1}
                  placeholder="25"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  onWheel={(e) => e.currentTarget.blur()}
                  min="1"
                  required
                />
              </div>
            </div>

            <Separator className="bg-gray-200" />

            {/* ─── Components ─── */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <Label className="text-xs font-medium text-gray-600">
                  Componentes ({visibleComponents.length})
                </Label>
              </div>

              <div className="space-y-2">
                {visibleComponents.length === 0 ? (
                  <button
                    type="button"
                    onClick={addComponent}
                    className="w-full py-8 rounded-xl border-2 border-dashed border-gray-200 hover:border-gray-300 transition-colors cursor-pointer flex flex-col items-center gap-2"
                  >
                    <IconPlus className="size-5 text-gray-400" />
                    <span className="text-sm font-medium text-gray-400">
                      Agregar primer componente
                    </span>
                  </button>
                ) : (
                  visibleComponents.map((row) => {
                    const realIndex = varRows.indexOf(row);
                    return (
                      <ComponentItem
                        key={row.id ?? `new-${realIndex}`}
                        row={row}
                        index={realIndex}
                        allWorkTypes={activeWorkTypes}
                        onChange={handleVarChange}
                        onToggleWorkType={handleToggleWorkType}
                        onCreateWorkType={handleCreateWorkType}
                        onRemove={handleVarRemove}
                        onToggle={handleVarToggle}
                      />
                    );
                  })
                )}
              </div>

              {visibleComponents.length > 0 && (
                <button
                  type="button"
                  onClick={addComponent}
                  className="mt-2 w-full py-2.5 rounded-xl border-2 border-dashed border-gray-200 hover:border-gray-900 transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <IconPlus className="size-4 text-gray-400" />
                  <span className="text-xs font-medium text-gray-400">Agregar componente</span>
                </button>
              )}
            </div>

            <Separator className="bg-gray-200" />

            {/* ─── Kit Materiales ─── */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <Label className="text-xs font-medium text-gray-600">
                  Kit Materiales ({visibleMaterials.length})
                </Label>
              </div>

              <div className="space-y-2">
                {visibleMaterials.length === 0 ? (
                  <button
                    type="button"
                    onClick={addMaterial}
                    className="w-full py-8 rounded-xl border-2 border-dashed border-gray-200 hover:border-gray-900 transition-colors cursor-pointer flex flex-col items-center gap-2"
                  >
                    <IconPlus className="size-5 text-gray-400" />
                    <span className="text-sm font-medium text-gray-400">
                      Agregar primer material
                    </span>
                  </button>
                ) : (
                  visibleMaterials.map((row) => {
                    const realIndex = varRows.indexOf(row);
                    return (
                      <MaterialItem
                        key={row.id ?? `mat-${realIndex}`}
                        row={row}
                        index={realIndex}
                        onChange={handleVarChange}
                        onRemove={handleVarRemove}
                        onToggle={handleVarToggle}
                      />
                    );
                  })
                )}
              </div>

              {visibleMaterials.length > 0 && (
                <button
                  type="button"
                  onClick={addMaterial}
                  className="mt-2 w-full py-2.5 rounded-xl border-2 border-dashed border-gray-200 hover:border-gray-900 transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <IconPlus className="size-4 text-gray-400" />
                  <span className="text-xs font-medium text-gray-400">Agregar material</span>
                </button>
              )}
            </div>
          </div>

          <DrawerFooter>
            <Button type="submit" disabled={isSubmitting} className="w-full cursor-pointer">
              {isSubmitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" /> Guardando...
                </>
              ) : isEditing ? (
                "Guardar cambios"
              ) : (
                "Crear tipología"
              )}
            </Button>
            <DrawerClose asChild>
              <Button variant="outline" className="w-full cursor-pointer">
                Cancelar
              </Button>
            </DrawerClose>
          </DrawerFooter>
        </form>
      </DrawerContent>
    </Drawer>
  );
}
