"use client";

import {
  ComponentSearch,
  filterByNameOrCode,
  sortByNameThenCode,
} from "@/components/ComponentSearch";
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
import { cn } from "@premade/ui/lib/utils";
import { IconChevronDown } from "@tabler/icons-react";
import { format } from "date-fns";
import { Loader2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

// ─── Types ──────────────────────────────────────────────────
interface WorkTypeRow {
  workTypeId: string;
  workTypeName: string;
  quantity: string;
}

interface VariableSection {
  variableId: string;
  variableName: string;
  variableCode: string;
  workTypes: WorkTypeRow[];
}

interface ProductionDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editEntry?: ProductionEntry | null;
  entries: ProductionEntry[];
  workTypes: WorkType[];
  crews: Crew[];
  onUpdate: (
    id: string,
    updates: { date?: string; quantity: number; workTypeId?: string; crewId?: string }
  ) => Promise<boolean>;
  onDelete: (id: string) => Promise<boolean>;
  onSuccess: () => void;
}

export function ProductionDrawer({
  open,
  onOpenChange,
  editEntry,
  entries,
  workTypes: allWorkTypes,
  crews: allCrews,
  onUpdate,
  onDelete,
  onSuccess,
}: ProductionDrawerProps) {
  const isEditMode = !!editEntry;

  // ─── Stores ───────────────────────────────────────────────
  const { projects } = useProjectStore();
  const { products, fetchProducts } = useProductStore();
  const { variables, fetchVariables } = useVariableStore();
  const { crews: storeCrews, createCrew } = useCrewStore();
  const { workTypes: storeWorkTypes, fetchWorkTypes } = useWorkTypeStore();
  const { bulkCreateEntries: bulkCreateProduction } = useProductionStore();

  // ─── State ────────────────────────────────────────────────
  const [projectId, setProjectId] = useState("");
  const [productId, setProductId] = useState("");
  const [crewId, setCrewId] = useState("");
  const [dateStr, setDateStr] = useState(format(new Date(), "yyyy-MM-dd"));
  const [sections, setSections] = useState<VariableSection[]>([]);
  const [collapsedVars, setCollapsedVars] = useState<Set<string>>(new Set());
  const [existingEntries, setExistingEntries] = useState<Map<string, ProductionEntry>>(new Map());
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [newCrewName, setNewCrewName] = useState("");
  const [creatingCrew, setCreatingCrew] = useState(false);
  const [componentSearch, setComponentSearch] = useState("");

  // ─── Derived ──────────────────────────────────────────────
  const activeProjects = useMemo(() => projects.filter((p) => p.status === "active"), [projects]);
  const activeCrews = useMemo(
    () => (storeCrews.length > 0 ? storeCrews : allCrews).filter((c) => c.status === "active"),
    [storeCrews, allCrews]
  );
  const effectiveWorkTypes = useMemo(
    () => (storeWorkTypes.length > 0 ? storeWorkTypes : allWorkTypes),
    [storeWorkTypes, allWorkTypes]
  );
  const workTypeMap = useMemo(
    () => new Map(effectiveWorkTypes.map((wt) => [wt.id, wt.name])),
    [effectiveWorkTypes]
  );

  // ─── Reset on open/close ──────────────────────────────────
  useEffect(() => {
    if (!open) {
      setProjectId("");
      setProductId("");
      setCrewId("");
      setDateStr(format(new Date(), "yyyy-MM-dd"));
      setSections([]);
      setCollapsedVars(new Set());
      setExistingEntries(new Map());
      setNewCrewName("");
      setCreatingCrew(false);
      setComponentSearch("");
      return;
    }
    if (editEntry) {
      setProjectId(editEntry.projectId);
      setProductId(editEntry.productId);
      setCrewId(editEntry.crewId);
      setDateStr(editEntry.date);
    }
  }, [open, editEntry]);

  // Fetch work types on open
  useEffect(() => {
    if (open && storeWorkTypes.length === 0) fetchWorkTypes();
  }, [open, storeWorkTypes.length, fetchWorkTypes]);

  // Edit mode: fetch products + variables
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
      setSections([]);
      setComponentSearch("");
    }
  }, [projectId, isEditMode, fetchProducts]);

  // Cascade: product → variables (create mode only)
  const prevProductId = useRef("");
  useEffect(() => {
    if (!projectId || !productId || isEditMode) return;
    if (productId !== prevProductId.current) {
      prevProductId.current = productId;
      fetchVariables(projectId, productId);
      setSections([]);
      setComponentSearch("");
    }
  }, [projectId, productId, isEditMode, fetchVariables]);

  // Build sections when variables load
  useEffect(() => {
    if (variables.length === 0 || !productId) return;
    const componentVars = variables.filter((v) => (v.kind ?? "component") === "component");
    const newSections: VariableSection[] = componentVars.map((v) => ({
      variableId: v.id,
      variableName: v.name,
      variableCode: v.code,
      workTypes: (v.workTypeIds ?? []).map((wtId) => ({
        workTypeId: wtId,
        workTypeName: workTypeMap.get(wtId) ?? wtId,
        quantity: "",
      })),
    }));

    // Edit mode: pre-fill from sibling entries
    if (isEditMode && editEntry) {
      const siblings = entries.filter(
        (e) =>
          e.date === editEntry.date &&
          e.projectId === editEntry.projectId &&
          e.productId === editEntry.productId &&
          e.crewId === editEntry.crewId
      );
      const map = new Map<string, ProductionEntry>();
      for (const e of siblings) map.set(`${e.variableId}_${e.workTypeId}`, e);
      setExistingEntries(map);

      for (const section of newSections) {
        for (const wt of section.workTypes) {
          const existing = map.get(`${section.variableId}_${wt.workTypeId}`);
          if (existing) wt.quantity = String(existing.quantity);
        }
      }
    }

    setSections(newSections);
  }, [variables, productId, workTypeMap, isEditMode, editEntry, entries]);

  // ─── Memoized filtered & sorted sections ─────────────
  const filteredSections = useMemo(
    () => sortByNameThenCode(filterByNameOrCode(sections, componentSearch)),
    [sections, componentSearch]
  );

  // ─── Helpers ──────────────────────────────────────────────
  function updateWorkTypeQuantity(variableId: string, workTypeId: string, value: string) {
    setSections((prev) =>
      prev.map((s) =>
        s.variableId === variableId
          ? {
              ...s,
              workTypes: s.workTypes.map((wt) =>
                wt.workTypeId === workTypeId ? { ...wt, quantity: value } : wt
              ),
            }
          : s
      )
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

  // ─── Save ─────────────────────────────────────────────────
  const hasAnyQty = sections.some((s) =>
    s.workTypes.some((wt) => (Number.parseInt(wt.quantity, 10) || 0) > 0)
  );

  async function handleSave() {
    if (isSubmitting || !hasAnyQty) return;
    setIsSubmitting(true);

    if (isEditMode && editEntry) {
      // Reconcile: update changed, delete zeroed, create new
      const dateChanged = dateStr !== editEntry.date;
      const updates: { id: string; data: { date?: string; quantity: number; crewId?: string } }[] = [];
      const deletes: string[] = [];
      const newItems: { variableId: string; workTypeId: string; quantity: number }[] = [];

      for (const section of sections) {
        for (const wt of section.workTypes) {
          const key = `${section.variableId}_${wt.workTypeId}`;
          const existing = existingEntries.get(key);
          const qty = Number.parseInt(wt.quantity, 10) || 0;

          if (existing && qty > 0) {
            if (qty !== existing.quantity || crewId !== existing.crewId || dateChanged) {
              updates.push({
                id: existing.id,
                data: {
                  quantity: qty,
                  ...(crewId !== existing.crewId ? { crewId } : {}),
                  ...(dateChanged ? { date: dateStr } : {}),
                },
              });
            }
          } else if (existing && qty <= 0) {
            deletes.push(existing.id);
          } else if (!existing && qty > 0) {
            newItems.push({
              variableId: section.variableId,
              workTypeId: wt.workTypeId,
              quantity: qty,
            });
          }
        }
      }

      let allOk = true;
      for (const u of updates) {
        if (!(await onUpdate(u.id, u.data))) allOk = false;
      }
      for (const d of deletes) {
        if (!(await onDelete(d))) allOk = false;
      }
      if (newItems.length > 0) {
        if (
          !(await bulkCreateProduction({
            projectId,
            productId,
            crewId,
            date: dateStr,
            items: newItems,
          }))
        )
          allOk = false;
      }

      setIsSubmitting(false);
      if (allOk) {
        onOpenChange(false);
        onSuccess();
      }
    } else {
      // Create mode: bulk create all non-zero
      const items: { variableId: string; workTypeId: string; quantity: number }[] = [];
      for (const section of sections) {
        for (const wt of section.workTypes) {
          const qty = Number.parseInt(wt.quantity, 10) || 0;
          if (qty > 0)
            items.push({
              variableId: section.variableId,
              workTypeId: wt.workTypeId,
              quantity: qty,
            });
        }
      }

      if (items.length === 0) {
        toast.error("Ingresa al menos una cantidad");
        setIsSubmitting(false);
        return;
      }

      const success = await bulkCreateProduction({
        projectId,
        productId,
        crewId,
        date: dateStr,
        items,
      });
      setIsSubmitting(false);
      if (success) {
        onOpenChange(false);
        onSuccess();
      }
    }
  }

  // ─── Render ───────────────────────────────────────────────
  const canSave = !!projectId && !!productId && !!crewId && hasAnyQty;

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
                disabled={false}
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

            {/* Grouped sections: variable → work types */}
            {productId && crewId && sections.length > 0 && (
              <div className="space-y-2 pt-2">
                <ComponentSearch value={componentSearch} onChange={setComponentSearch} />
                {filteredSections.map((section) => {
                  const isCollapsed = collapsedVars.has(section.variableId);
                  const filledCount = section.workTypes.filter(
                    (wt) => (Number.parseInt(wt.quantity, 10) || 0) > 0
                  ).length;
                  return (
                    <div key={section.variableId} className="rounded-xl border border-gray-200">
                      <button
                        type="button"
                        onClick={() => toggleCollapse(section.variableId)}
                        className="flex items-center gap-2 w-full px-3 py-2.5 hover:bg-gray-50 transition-colors cursor-pointer rounded-xl"
                      >
                        <IconChevronDown
                          className={cn(
                            "size-4 text-gray-400 transition-transform",
                            isCollapsed && "-rotate-90"
                          )}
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
                                step={1}
                                min={0}
                                placeholder="0"
                                value={wt.quantity}
                                onChange={(e) =>
                                  updateWorkTypeQuantity(
                                    section.variableId,
                                    wt.workTypeId,
                                    e.target.value
                                  )
                                }
                                onWheel={(e) => e.currentTarget.blur()}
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
                {filteredSections.length === 0 && sections.length > 0 && (
                  <p className="text-sm text-gray-400 text-center py-4">
                    Sin resultados para "{componentSearch}"
                  </p>
                )}
              </div>
            )}

            {productId && crewId && sections.length === 0 && variables.length > 0 && (
              <p className="text-sm text-gray-400 text-center py-4">
                No hay componentes configurados para esta tipología
              </p>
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
      </DrawerContent>
    </Drawer>
  );
}
