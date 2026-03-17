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
  Drawer,
  DrawerContent,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@premade/ui/components/drawer";
import { Input } from "@premade/ui/components/input";
import { Label } from "@premade/ui/components/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@premade/ui/components/select";
import { cn } from "@premade/ui/lib/utils";
import { IconChevronDown } from "@tabler/icons-react";
import { format } from "date-fns";
import { Loader2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

/** Work-type row inside a production variable section */
interface WorkTypeRow {
  workTypeId: string;
  workTypeName: string;
  quantity: string;
}

/** Production mode — each variable has nested work type rows */
interface VariableSection {
  variableId: string;
  variableName: string;
  variableCode: string;
  workTypes: WorkTypeRow[];
}

interface ProductionDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** If provided, drawer opens in edit mode for this entry */
  editEntry?: ProductionEntry | null;
  /** Maps for display in edit mode */
  productMap: Record<string, string>;
  variableMap: Record<string, string>;
  workTypes: WorkType[];
  crews: Crew[];
  /** Update an existing entry */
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

  // ─── Stores (for create mode) ─────────────────────────────
  const { projects } = useProjectStore();
  const { products, fetchProducts } = useProductStore();
  const { variables, fetchVariables } = useVariableStore();
  const { crews: storeCrews, createCrew } = useCrewStore();
  const { workTypes: storeWorkTypes, fetchWorkTypes } = useWorkTypeStore();
  const { bulkCreateEntries: bulkCreateProduction } = useProductionStore();

  // ─── Create mode state ────────────────────────────────────
  const [projectId, setProjectId] = useState("");
  const [productIdCreate, setProductIdCreate] = useState("");
  const [crewIdCreate, setCrewIdCreate] = useState("");
  const [dateStr, setDateStr] = useState(format(new Date(), "yyyy-MM-dd"));
  const [sections, setSections] = useState<VariableSection[]>([]);
  const [collapsedVars, setCollapsedVars] = useState<Set<string>>(new Set());
  const [newCrewName, setNewCrewName] = useState("");
  const [creatingCrew, setCreatingCrew] = useState(false);

  // ─── Edit mode state ──────────────────────────────────────
  const [editQty, setEditQty] = useState("");
  const [editWorkTypeId, setEditWorkTypeId] = useState("");
  const [editCrewId, setEditCrewId] = useState("");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittingRef = useRef(false);

  // ─── Derived ──────────────────────────────────────────────
  const activeProjects = useMemo(
    () => projects.filter((p) => p.status === "active"),
    [projects],
  );
  const activeCrews = useMemo(
    () => (storeCrews.length > 0 ? storeCrews : allCrews).filter((c) => c.status === "active"),
    [storeCrews, allCrews],
  );
  const workTypeMap = useMemo(
    () => new Map((storeWorkTypes.length > 0 ? storeWorkTypes : allWorkTypes).map((wt) => [wt.id, wt.name])),
    [storeWorkTypes, allWorkTypes],
  );

  // Work types for the variable being edited
  const editVariableWts = useMemo(() => {
    if (!editEntry) return [];
    const variable = variables.find((v) => v.id === editEntry.variableId);
    if (!variable) return [];
    return (variable.workTypeIds ?? []).map((wtId) => ({
      id: wtId,
      name: workTypeMap.get(wtId) ?? wtId,
    }));
  }, [editEntry, variables, workTypeMap]);

  // ─── Reset on open/close ──────────────────────────────────
  useEffect(() => {
    if (!open) {
      setProjectId("");
      setProductIdCreate("");
      setCrewIdCreate("");
      setDateStr(format(new Date(), "yyyy-MM-dd"));
      setSections([]);
      setCollapsedVars(new Set());
      setNewCrewName("");
      setEditQty("");
      setEditWorkTypeId("");
      setEditCrewId("");
      return;
    }
    // Edit mode: sync from entry
    if (editEntry) {
      setEditQty(String(editEntry.quantity));
      setEditWorkTypeId(editEntry.workTypeId);
      setEditCrewId(editEntry.crewId);
    }
  }, [open, editEntry]);

  // Fetch work types on open
  useEffect(() => {
    if (open && storeWorkTypes.length === 0) fetchWorkTypes();
  }, [open, storeWorkTypes.length, fetchWorkTypes]);

  // Edit mode: fetch variables to get work type list for the component
  useEffect(() => {
    if (open && editEntry) {
      fetchVariables(editEntry.projectId, editEntry.productId);
    }
  }, [open, editEntry, fetchVariables]);

  // Cascade: project → products
  useEffect(() => {
    if (projectId) {
      fetchProducts(projectId);
      setProductIdCreate("");
      setSections([]);
    }
  }, [projectId, fetchProducts]);

  // Cascade: product → variables
  useEffect(() => {
    if (projectId && productIdCreate) {
      fetchVariables(projectId, productIdCreate);
    }
  }, [projectId, productIdCreate, fetchVariables]);

  // Build sections when variables load
  useEffect(() => {
    if (variables.length > 0 && productIdCreate) {
      const componentVars = variables.filter((v) => (v.kind ?? "component") === "component");
      setSections(
        componentVars.map((v) => ({
          variableId: v.id,
          variableName: v.name,
          variableCode: v.code,
          workTypes: (v.workTypeIds ?? []).map((wtId) => ({
            workTypeId: wtId,
            workTypeName: workTypeMap.get(wtId) ?? wtId,
            quantity: "",
          })),
        })),
      );
    }
  }, [variables, productIdCreate, workTypeMap]);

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
      if (created) setCrewIdCreate(created.id);
      toast.success("Cuadrilla creada");
    }
  }

  // ─── Helpers ──────────────────────────────────────────────
  function updateWorkTypeQuantity(variableId: string, workTypeId: string, value: string) {
    setSections((prev) =>
      prev.map((s) =>
        s.variableId === variableId
          ? {
              ...s,
              workTypes: s.workTypes.map((wt) =>
                wt.workTypeId === workTypeId ? { ...wt, quantity: value } : wt,
              ),
            }
          : s,
      ),
    );
  }

  function toggleCollapse(variableId: string) {
    setCollapsedVars((prev) => {
      const next = new Set(prev);
      if (next.has(variableId)) next.delete(variableId);
      else next.add(variableId);
      return next;
    });
  }

  // ─── Submit (create) ─────────────────────────────────────
  async function handleCreateSubmit() {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setIsSubmitting(true);

    const items: { variableId: string; workTypeId: string; quantity: number }[] = [];
    for (const section of sections) {
      for (const wt of section.workTypes) {
        const qty = Number.parseInt(wt.quantity, 10);
        if (qty > 0) {
          items.push({
            variableId: section.variableId,
            workTypeId: wt.workTypeId,
            quantity: qty,
          });
        }
      }
    }

    if (items.length === 0) {
      toast.error("Ingresa al menos una cantidad");
      setIsSubmitting(false);
      submittingRef.current = false;
      return;
    }

    const success = await bulkCreateProduction({
      projectId,
      productId: productIdCreate,
      crewId: crewIdCreate,
      date: dateStr,
      items,
    });

    setIsSubmitting(false);
    submittingRef.current = false;
    if (success) {
      onOpenChange(false);
      onSuccess();
    }
  }

  // ─── Submit (edit) ────────────────────────────────────────
  async function handleEditSubmit() {
    if (!editEntry) return;
    const q = Number.parseInt(editQty, 10);
    if (Number.isNaN(q) || q <= 0) return;
    setIsSubmitting(true);
    const updates: { quantity: number; workTypeId?: string; crewId?: string } = { quantity: q };
    if (editWorkTypeId && editWorkTypeId !== editEntry.workTypeId) updates.workTypeId = editWorkTypeId;
    if (editCrewId && editCrewId !== editEntry.crewId) updates.crewId = editCrewId;
    const success = await onUpdate(editEntry.id, updates);
    setIsSubmitting(false);
    if (success) {
      onOpenChange(false);
      onSuccess();
    }
  }

  // ─── Render ───────────────────────────────────────────────
  const canCreate = !!projectId && !!productIdCreate && !!crewIdCreate;

  return (
    <Drawer open={open} onOpenChange={onOpenChange} direction="right">
      <DrawerContent className="h-full w-full max-w-[28rem] ml-auto">
        <DrawerHeader>
          <DrawerTitle className="text-lg font-medium">
            {isEditMode ? "Editar producción" : "Registrar producción"}
          </DrawerTitle>
        </DrawerHeader>

        <div className="px-4 overflow-y-auto hide-scrollbar flex-1">
          {/* ─── EDIT MODE ──────────────────────────────── */}
          {isEditMode && editEntry && (
            <div className="space-y-4">
              {/* 1. Cuadrilla */}
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-gray-600">Cuadrilla</Label>
                <Select value={editCrewId} onValueChange={setEditCrewId}>
                  <SelectTrigger variant="gris">
                    <SelectValue placeholder="Cuadrilla" />
                  </SelectTrigger>
                  <SelectContent>
                    {allCrews.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* 2. Tipología / Componente info */}
              <div className="bg-gris rounded-xl px-3 py-2.5 space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-gray-400">Tipología</span>
                  <span className="text-sm font-medium text-gray-800">
                    {productMap[editEntry.productId] ?? "—"}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-gray-400">Componente</span>
                  <span className="text-sm font-medium text-gray-800">
                    {variableMap[editEntry.variableId] ?? "—"}
                  </span>
                </div>
                <p className="text-xs font-medium text-gray-400">{editEntry.date}</p>
              </div>

              {/* 3. Tipo de trabajo — all work types for this component */}
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-gray-600">Tipo de trabajo</Label>
                {editVariableWts.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {editVariableWts.map((wt) => (
                      <button
                        key={wt.id}
                        type="button"
                        onClick={() => setEditWorkTypeId(wt.id)}
                        className={cn(
                          "px-3 py-1.5 rounded-lg text-sm font-medium transition-colors cursor-pointer",
                          editWorkTypeId === wt.id
                            ? "bg-gray-900 text-white"
                            : "bg-gris text-gray-600 hover:bg-gray-200",
                        )}
                      >
                        {wt.name}
                      </button>
                    ))}
                  </div>
                ) : (
                  <Select value={editWorkTypeId} onValueChange={setEditWorkTypeId}>
                    <SelectTrigger variant="gris">
                      <SelectValue placeholder="Tipo de trabajo" />
                    </SelectTrigger>
                    <SelectContent>
                      {allWorkTypes.map((wt) => (
                        <SelectItem key={wt.id} value={wt.id}>
                          {wt.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>

              {/* 4. Cantidad */}
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-gray-600">Cantidad</Label>
                <Input
                  variant="gris"
                  type="number"
                  min={1}
                  value={editQty}
                  onChange={(e) => setEditQty(e.target.value)}
                />
              </div>
            </div>
          )}

          {/* ─── CREATE MODE (single step) ───────────────── */}
          {!isEditMode && (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-gray-600">Fecha</Label>
                <Input
                  variant="gris"
                  type="date"
                  value={dateStr}
                  onChange={(e) => setDateStr(e.target.value)}
                />
              </div>

              <ProjectSelect
                projects={activeProjects}
                value={projectId}
                onValueChange={setProjectId}
                onCreateNavigate={() => {
                  onOpenChange(false);
                  window.location.href = "/dash/proyectos";
                }}
              />

              {projectId && (
                <ProductSelect
                  products={products}
                  value={productIdCreate}
                  onValueChange={setProductIdCreate}
                  onCreateNavigate={() => {
                    onOpenChange(false);
                    window.location.href = `/dash/proyectos/${projectId}`;
                  }}
                />
              )}

              {projectId && (
                <CrewSelect
                  crews={activeCrews}
                  value={crewIdCreate}
                  onValueChange={setCrewIdCreate}
                  inlineCreate={{
                    newName: newCrewName,
                    onNewNameChange: setNewCrewName,
                    onCreate: handleCreateCrew,
                    creating: creatingCrew,
                  }}
                />
              )}

              {/* Quantities — appear inline when selects are filled */}
              {canCreate && sections.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-gray-200">
                  <p className="text-xs font-medium text-gray-500">Cantidades por componente</p>
                  {sections.map((section) => {
                    const isCollapsed = collapsedVars.has(section.variableId);
                    const filledCount = section.workTypes.filter(
                      (wt) => Number.parseInt(wt.quantity, 10) > 0,
                    ).length;
                    return (
                      <div key={section.variableId} className="rounded-xl border border-gray-200">
                        <button
                          type="button"
                          onClick={() => toggleCollapse(section.variableId)}
                          className="flex items-center gap-2 w-full px-3 py-2.5 hover:bg-gray-50 transition-colors cursor-pointer rounded-xl"
                        >
                          <IconChevronDown
                            className={`size-4 text-gray-400 transition-transform ${isCollapsed ? "-rotate-90" : ""}`}
                          />
                          <div className="flex flex-col items-start min-w-0 flex-1">
                            <span className="text-sm font-medium text-gray-800 truncate">
                              {section.variableName}
                            </span>
                            <span className="text-xs font-medium text-gray-400">
                              {section.variableCode}
                            </span>
                          </div>
                          {filledCount > 0 && (
                            <span className="text-xs font-medium text-gray-500 bg-gris rounded-full px-2 py-0.5">
                              {filledCount}/{section.workTypes.length}
                            </span>
                          )}
                        </button>
                        {!isCollapsed && section.workTypes.length > 0 && (
                          <div className="px-3 pb-3 space-y-1.5">
                            {section.workTypes.map((wt) => (
                              <div key={wt.workTypeId} className="flex items-center gap-3 pl-6">
                                <span className="text-sm font-medium text-gray-600 flex-1 truncate">
                                  {wt.workTypeName}
                                </span>
                                <Input
                                  variant="gris"
                                  type="number"
                                  min={0}
                                  placeholder="0"
                                  value={wt.quantity}
                                  onChange={(e) =>
                                    updateWorkTypeQuantity(
                                      section.variableId,
                                      wt.workTypeId,
                                      e.target.value,
                                    )
                                  }
                                  className="w-20 text-center shrink-0"
                                />
                              </div>
                            ))}
                          </div>
                        )}
                        {!isCollapsed && section.workTypes.length === 0 && (
                          <p className="px-3 pb-3 pl-9 text-xs text-gray-400">
                            Sin tipos de trabajo asignados
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {canCreate && sections.length === 0 && productIdCreate && (
                <p className="text-sm text-gray-400 text-center py-4">
                  No hay componentes configurados para esta tipología
                </p>
              )}
            </div>
          )}
        </div>

        <DrawerFooter>
          {isEditMode ? (
            <Button
              onClick={handleEditSubmit}
              disabled={isSubmitting}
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
          ) : (
            <Button
              onClick={handleCreateSubmit}
              disabled={isSubmitting || !canCreate}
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
          )}
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}
