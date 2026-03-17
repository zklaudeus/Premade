"use client";

import { CrewSelect, ProductSelect, ProjectSelect } from "@/components/EntrySelects";
import { useCrewStore } from "@/stores/crew-store";
import { useProductStore } from "@/stores/product-store";
import { useProductionStore } from "@/stores/production-store";
import { useProjectStore } from "@/stores/project-store";
import { useVariableStore } from "@/stores/variable-store";
import { useWorkTypeStore } from "@/stores/work-type-store";
import type { Crew, ProductionEntry, WorkType } from "@premade/types";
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
  Drawer,
  DrawerContent,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@premade/ui/components/drawer";
import { Input } from "@premade/ui/components/input";
import { Label } from "@premade/ui/components/label";
import { cn } from "@premade/ui/lib/utils";
import { format } from "date-fns";
import { Loader2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

interface ProductionDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editEntry?: ProductionEntry | null;
  productMap: Record<string, string>;
  variableMap: Record<string, string>;
  workTypes: WorkType[];
  crews: Crew[];
  onUpdate: (
    id: string,
    updates: { quantity: number; workTypeId?: string; crewId?: string },
  ) => Promise<boolean>;
  onSuccess: () => void;
}

export function ProductionDrawer({
  open,
  onOpenChange,
  editEntry,
  productMap,
  variableMap,
  workTypes: allWorkTypes,
  crews: allCrews,
  onUpdate,
  onSuccess,
}: ProductionDrawerProps) {
  const isEditMode = !!editEntry;

  // ─── Stores ───────────────────────────────────────────────
  const { projects } = useProjectStore();
  const { products, fetchProducts } = useProductStore();
  const { variables, fetchVariables } = useVariableStore();
  const { crews: storeCrews, createCrew } = useCrewStore();
  const { workTypes: storeWorkTypes, fetchWorkTypes } = useWorkTypeStore();
  const { createEntry: createProduction } = useProductionStore();

  // ─── Unified state ────────────────────────────────────────
  const [projectId, setProjectId] = useState("");
  const [productId, setProductId] = useState("");
  const [variableId, setVariableId] = useState("");
  const [crewId, setCrewId] = useState("");
  const [dateStr, setDateStr] = useState(format(new Date(), "yyyy-MM-dd"));
  const [workTypeId, setWorkTypeId] = useState("");
  const [quantity, setQuantity] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [original, setOriginal] = useState<Record<string, string> | null>(null);

  // Crew inline creation
  const [newCrewName, setNewCrewName] = useState("");
  const [creatingCrew, setCreatingCrew] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);

  // ─── Derived ──────────────────────────────────────────────
  const activeProjects = useMemo(
    () => projects.filter((p) => p.status === "active"),
    [projects],
  );
  const activeCrews = useMemo(
    () => (storeCrews.length > 0 ? storeCrews : allCrews).filter((c) => c.status === "active"),
    [storeCrews, allCrews],
  );
  const effectiveWorkTypes = useMemo(
    () => (storeWorkTypes.length > 0 ? storeWorkTypes : allWorkTypes),
    [storeWorkTypes, allWorkTypes],
  );
  const workTypeMap = useMemo(
    () => new Map(effectiveWorkTypes.map((wt) => [wt.id, wt.name])),
    [effectiveWorkTypes],
  );

  // Component variables for selected product
  const componentVariables = useMemo(
    () => variables.filter((v) => (v.kind ?? "component") === "component"),
    [variables],
  );

  // Work types for selected variable
  const variableWorkTypes = useMemo(() => {
    const variable = componentVariables.find((v) => v.id === variableId);
    if (!variable) return [];
    return (variable.workTypeIds ?? []).map((wtId) => ({
      id: wtId,
      name: workTypeMap.get(wtId) ?? wtId,
    }));
  }, [variableId, componentVariables, workTypeMap]);

  // ─── Reset on open/close ──────────────────────────────────
  useEffect(() => {
    if (!open) {
      setProjectId("");
      setProductId("");
      setVariableId("");
      setCrewId("");
      setDateStr(format(new Date(), "yyyy-MM-dd"));
      setWorkTypeId("");
      setQuantity("");
      setNewCrewName("");
      setCreatingCrew(false);
      setOriginal(null);
      return;
    }
    if (editEntry) {
      setProjectId(editEntry.projectId);
      setProductId(editEntry.productId);
      setVariableId(editEntry.variableId);
      setCrewId(editEntry.crewId);
      setDateStr(editEntry.date);
      setWorkTypeId(editEntry.workTypeId);
      setQuantity(String(editEntry.quantity));
      setOriginal({
        crewId: editEntry.crewId,
        workTypeId: editEntry.workTypeId,
      });
    }
  }, [open, editEntry]);

  // Fetch work types on open
  useEffect(() => {
    if (open && storeWorkTypes.length === 0) fetchWorkTypes();
  }, [open, storeWorkTypes.length, fetchWorkTypes]);

  // Edit mode: fetch products + variables for the entry
  useEffect(() => {
    if (open && editEntry) {
      fetchProducts(editEntry.projectId);
      fetchVariables(editEntry.projectId, editEntry.productId);
    }
  }, [open, editEntry, fetchProducts, fetchVariables]);

  // Cascade: project → products (create mode only)
  const prevProjectId = useRef("");
  useEffect(() => {
    if (!projectId || isEditMode) return;
    if (projectId !== prevProjectId.current) {
      prevProjectId.current = projectId;
      fetchProducts(projectId);
      setProductId("");
      setVariableId("");
      setWorkTypeId("");
    }
  }, [projectId, isEditMode, fetchProducts]);

  // Cascade: product → variables
  const prevProductId = useRef("");
  useEffect(() => {
    if (!projectId || !productId) return;
    if (productId !== prevProductId.current) {
      prevProductId.current = productId;
      fetchVariables(projectId, productId);
      if (!isEditMode) {
        setVariableId("");
        setWorkTypeId("");
      }
    }
  }, [projectId, productId, isEditMode, fetchVariables]);

  // Reset workTypeId when variable changes (create mode)
  useEffect(() => {
    if (!isEditMode) setWorkTypeId("");
  }, [variableId, isEditMode]);

  // ─── Crew creation ────────────────────────────────────────
  async function handleCreateCrew() {
    const trimmed = newCrewName.trim();
    if (!trimmed || creatingCrew) return;
    setCreatingCrew(true);
    const success = await createCrew({ name: trimmed });
    setCreatingCrew(false);
    if (success) {
      setNewCrewName("");
      const { crews: updated } = useCrewStore.getState();
      const created = updated.find((c) => c.name === trimmed);
      if (created) setCrewId(created.id);
      toast.success("Cuadrilla creada");
    }
  }

  // ─── Save logic ───────────────────────────────────────────
  function hasCriticalChange() {
    if (!isEditMode || !original) return false;
    return crewId !== original.crewId || workTypeId !== original.workTypeId;
  }

  async function handleSave() {
    if (isEditMode && hasCriticalChange()) {
      setConfirmOpen(true);
      return;
    }
    await doSave();
  }

  async function doSave() {
    if (isSubmitting) return;
    const qty = Number.parseInt(quantity, 10);
    if (!qty || qty <= 0) {
      toast.error("Ingresa una cantidad válida");
      return;
    }
    setIsSubmitting(true);

    if (isEditMode && editEntry) {
      const updates: { quantity: number; workTypeId?: string; crewId?: string } = { quantity: qty };
      if (workTypeId !== editEntry.workTypeId) updates.workTypeId = workTypeId;
      if (crewId !== editEntry.crewId) updates.crewId = crewId;
      const success = await onUpdate(editEntry.id, updates);
      setIsSubmitting(false);
      if (success) {
        onOpenChange(false);
        onSuccess();
      }
    } else {
      const success = await createProduction({
        projectId,
        productId,
        variableId,
        crewId,
        workTypeId,
        date: dateStr,
        quantity: qty,
      });
      setIsSubmitting(false);
      if (success) {
        onOpenChange(false);
        onSuccess();
      }
    }
  }

  // ─── Render ───────────────────────────────────────────────
  const canSave =
    !!projectId && !!productId && !!variableId && !!crewId && !!workTypeId && !!quantity;

  return (
    <Drawer open={open} onOpenChange={onOpenChange} direction="right">
      <DrawerContent className="h-full w-full max-w-[28rem] ml-auto">
        <DrawerHeader>
          <DrawerTitle className="text-lg font-medium">
            {isEditMode ? "Editar producción" : "Registrar producción"}
          </DrawerTitle>
        </DrawerHeader>

        <div className="px-4 overflow-y-auto hide-scrollbar flex-1">
          <div className="space-y-4">
            {/* Fecha */}
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-gray-600">Fecha</Label>
              <Input
                variant="gris"
                type="date"
                value={dateStr}
                onChange={(e) => setDateStr(e.target.value)}
                disabled={isEditMode}
              />
            </div>

            {/* Proyecto */}
            <ProjectSelect
              projects={activeProjects}
              value={projectId}
              onValueChange={(v) => {
                if (!isEditMode) setProjectId(v);
              }}
              onCreateNavigate={() => {
                onOpenChange(false);
                window.location.href = "/dash/proyectos";
              }}
            />

            {/* Tipología */}
            {projectId && (
              <ProductSelect
                products={products}
                value={productId}
                onValueChange={(v) => {
                  if (!isEditMode) setProductId(v);
                }}
                onCreateNavigate={() => {
                  onOpenChange(false);
                  window.location.href = `/dash/proyectos/${projectId}`;
                }}
              />
            )}

            {/* Cuadrilla */}
            {projectId && (
              <CrewSelect
                crews={activeCrews}
                value={crewId}
                onValueChange={setCrewId}
                inlineCreate={{
                  newName: newCrewName,
                  onNewNameChange: setNewCrewName,
                  onCreate: handleCreateCrew,
                  creating: creatingCrew,
                }}
              />
            )}

            {/* Componente — toggle chips */}
            {productId && componentVariables.length > 0 && (
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-gray-600">Componente</Label>
                <div className="flex flex-wrap gap-1.5">
                  {componentVariables.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => {
                        if (!isEditMode) setVariableId(v.id);
                      }}
                      className={cn(
                        "px-3 py-1.5 rounded-lg text-sm font-medium transition-colors",
                        !isEditMode && "cursor-pointer",
                        isEditMode && "cursor-default",
                        variableId === v.id
                          ? "bg-gray-900 text-white"
                          : "bg-gris text-gray-600 hover:bg-gray-200",
                      )}
                    >
                      {v.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Tipo de trabajo — toggle chips */}
            {variableId && variableWorkTypes.length > 0 && (
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-gray-600">Tipo de trabajo</Label>
                <div className="flex flex-wrap gap-1.5">
                  {variableWorkTypes.map((wt) => (
                    <button
                      key={wt.id}
                      type="button"
                      onClick={() => setWorkTypeId(wt.id)}
                      className={cn(
                        "px-3 py-1.5 rounded-lg text-sm font-medium transition-colors cursor-pointer",
                        workTypeId === wt.id
                          ? "bg-gray-900 text-white"
                          : "bg-gris text-gray-600 hover:bg-gray-200",
                      )}
                    >
                      {wt.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {variableId && variableWorkTypes.length === 0 && (
              <p className="text-xs text-gray-400">
                Sin tipos de trabajo asignados a este componente
              </p>
            )}

            {/* Cantidad */}
            {workTypeId && (
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-gray-600">Cantidad</Label>
                <Input
                  variant="gris"
                  type="number"
                  min={1}
                  placeholder="0"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                />
              </div>
            )}
          </div>
        </div>

        <DrawerFooter>
          <Button
            onClick={handleSave}
            disabled={isSubmitting || !canSave}
            className="w-full cursor-pointer"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="size-4 animate-spin" /> Guardando...
              </>
            ) : (
              "Guardar"
            )}
          </Button>
        </DrawerFooter>

        {/* Confirm dialog for critical changes */}
        <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
          <DialogContent className="max-w-[24rem]">
            <DialogHeader>
              <DialogTitle className="text-lg font-medium">Confirmar cambios</DialogTitle>
              <DialogDescription className="text-sm text-gray-500">
                Vas a cambiar datos críticos (cuadrilla o tipo de trabajo). ¿Confirmar?
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setConfirmOpen(false)}
                className="cursor-pointer"
              >
                Cancelar
              </Button>
              <Button
                onClick={async () => {
                  setConfirmOpen(false);
                  await doSave();
                }}
                disabled={isSubmitting}
                className="cursor-pointer"
              >
                {isSubmitting ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  "Confirmar"
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </DrawerContent>
    </Drawer>
  );
}
