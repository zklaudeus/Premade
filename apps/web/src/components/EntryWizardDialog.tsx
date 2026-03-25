"use client";

import { callFunction } from "@/lib/firebase/functions";
import { useCrewStore } from "@/stores/crew-store";
import { useDispatchStore } from "@/stores/dispatch-store";
import { useProductStore } from "@/stores/product-store";
import { useProductionStore } from "@/stores/production-store";
import { useProjectStore } from "@/stores/project-store";
import { useVariableStore } from "@/stores/variable-store";
import { useWorkTypeStore } from "@/stores/work-type-store";
import type { DispatchEntry, Product, ProductionEntry, Project, Variable } from "@premade/types";
import { Button } from "@premade/ui/components/button";
import { Input } from "@premade/ui/components/input";
import { Label } from "@premade/ui/components/label";
import {
  IconArrowLeft,
  IconBox,
  IconBuildingFactory2,
  IconChevronDown,
  IconHome,
  IconPlus,
  IconTrash,
  IconTruckDelivery,
} from "@tabler/icons-react";
import { format } from "date-fns";
import { Loader2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { AnimatedDialog } from "./AnimatedDialog";
import { ComponentSearch, filterByNameOrCode, sortByNameThenCode } from "./ComponentSearch";
import { CrewSelect, ProductSelect, ProjectSelect } from "./EntrySelects";

// ─── Shared types ──────────────────────────────────────────

type EntryType = "produccion" | "despacho";
type DispatchMode = "complete" | "panels";
type Step = "type" | "dispatch-mode" | "project" | "quantities" | "dispatch-blocks";

/** Row for dispatch mode — flat quantity per variable */
interface QuantityRow {
  variableId: string;
  variableName: string;
  variableCode: string;
  requiredPerUnit: number;
  kind: "component" | "material";
  quantity: string;
}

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

/** A dispatch block represents one project+product combination */
interface DispatchBlock {
  id: string;
  projectId: string;
  productId: string;
  products: Product[];
  variables: Variable[];
  rows: QuantityRow[];
  housesCount: string;
  componentSearch: string;
  collapsed: boolean;
  stockMap: Map<string, number>;
  /** true when stock data loaded successfully — only show stock when this is true */
  stockReady: boolean;
  loadingProducts: boolean;
  loadingVariables: boolean;
}

interface EntryWizardDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultDate?: Date;
  defaultEntryType?: EntryType;
  onSuccess?: () => void;
  originRect?: DOMRect | null;
}

// ─── Helpers ───────────────────────────────────────────────

let blockCounter = 0;
function nextBlockId() {
  blockCounter += 1;
  return `block-${blockCounter}`;
}

function buildRows(vars: Variable[]): QuantityRow[] {
  return vars.map((v) => ({
    variableId: v.id,
    variableName: v.name,
    variableCode: v.code,
    requiredPerUnit: v.requiredPerUnit,
    kind: v.kind ?? "component",
    quantity: "",
  }));
}

function emptyBlock(): DispatchBlock {
  return {
    id: nextBlockId(),
    projectId: "",
    productId: "",
    products: [],
    variables: [],
    rows: [],
    housesCount: "",
    componentSearch: "",
    collapsed: false,
    stockMap: new Map(),
    stockReady: false,
    loadingProducts: false,
    loadingVariables: false,
  };
}

// Cache stock data per project so multiple blocks with the same project don't re-fetch
const stockCache = new Map<
  string,
  { stockMap: Map<string, number>; promise: Promise<Map<string, number>> | null; ready: boolean }
>();

async function fetchStockForProject(projectId: string): Promise<Map<string, number>> {
  const cached = stockCache.get(projectId);
  // Use `ready` flag — not size — so a project with 0 real stock is also cached correctly
  if (cached?.ready) return new Map(cached.stockMap);
  if (cached?.promise) return cached.promise;

  const promise = (async () => {
    const [prodRes, dispRes] = await Promise.all([
      callFunction<ProductionEntry[]>("getProductionEntriesFn", { projectId }),
      callFunction<DispatchEntry[]>("getDispatchEntriesFn", { projectId }),
    ]);
    // callFunction never throws — it returns { data, error }.
    // We must check the error field explicitly and throw so that
    // the .catch() in handleBlockProjectChange actually fires.
    if (prodRes.error || dispRes.error) {
      // Clear the in-flight promise so the next project selection retries
      stockCache.set(projectId, { stockMap: new Map(), promise: null, ready: false });
      throw new Error(prodRes.error ?? dispRes.error ?? "Error cargando stock");
    }
    const sm = new Map<string, number>();
    for (const e of prodRes.data ?? [])
      sm.set(e.variableId, (sm.get(e.variableId) ?? 0) + e.quantity);
    for (const e of dispRes.data ?? [])
      sm.set(e.variableId, (sm.get(e.variableId) ?? 0) - e.quantity);
    stockCache.set(projectId, { stockMap: sm, promise: null, ready: true });
    return sm;
  })();

  stockCache.set(projectId, { stockMap: new Map(), promise, ready: false });
  return promise;
}

// ─── Main Component ────────────────────────────────────────

export function EntryWizardDialog({
  open,
  onOpenChange,
  defaultDate,
  defaultEntryType,
  onSuccess,
  originRect,
}: EntryWizardDialogProps) {
  const { projects } = useProjectStore();
  const { products, fetchProducts } = useProductStore();
  const { variables, fetchVariables } = useVariableStore();
  const { crews, createCrew } = useCrewStore();
  const { workTypes, fetchWorkTypes } = useWorkTypeStore();
  const { bulkCreateEntries: bulkCreateProduction } = useProductionStore();

  const initialStep: Step = defaultEntryType
    ? defaultEntryType === "despacho"
      ? "dispatch-mode"
      : "project"
    : "type";

  const [step, setStep] = useState<Step>(initialStep);
  const [entryType, setEntryType] = useState<EntryType | null>(defaultEntryType ?? null);
  const [dispatchMode, setDispatchMode] = useState<DispatchMode | null>(null);

  // ── Production-only state ──
  const [projectId, setProjectId] = useState("");
  const [productId, setProductId] = useState("");
  const [crewId, setCrewId] = useState("");
  const [sections, setSections] = useState<VariableSection[]>([]);
  const [collapsedVars, setCollapsedVars] = useState<Set<string>>(new Set());
  const [componentSearch, setComponentSearch] = useState("");
  const [newCrewName, setNewCrewName] = useState("");
  const [creatingCrew, setCreatingCrew] = useState(false);

  // ── Dispatch multi-block state ──
  const [blocks, setBlocks] = useState<DispatchBlock[]>([emptyBlock()]);
  const [guideNumber, setGuideNumber] = useState("");

  // ── Shared state ──
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittingRef = useRef(false);

  const dateStr = defaultDate
    ? format(defaultDate, "yyyy-MM-dd")
    : format(new Date(), "yyyy-MM-dd");

  const activeProjects = useMemo(() => projects.filter((p) => p.status === "active"), [projects]);
  const activeCrews = useMemo(() => crews.filter((c) => c.status === "active"), [crews]);

  // ── Reset on close ──
  useEffect(() => {
    if (!open) {
      setStep(
        defaultEntryType ? (defaultEntryType === "despacho" ? "dispatch-mode" : "project") : "type"
      );
      setEntryType(defaultEntryType ?? null);
      setDispatchMode(null);
      setProjectId("");
      setProductId("");
      setCrewId("");
      setSections([]);
      setCollapsedVars(new Set());
      setComponentSearch("");
      setNewCrewName("");
      setCreatingCrew(false);
      setBlocks([emptyBlock()]);
      setGuideNumber("");
      // Clear stock cache so next open gets fresh data
      stockCache.clear();
    }
  }, [open, defaultEntryType]);

  // Fetch work types when dialog opens
  useEffect(() => {
    if (open && workTypes.length === 0) fetchWorkTypes();
  }, [open, workTypes.length, fetchWorkTypes]);

  const workTypeMap = useMemo(() => new Map(workTypes.map((wt) => [wt.id, wt.name])), [workTypes]);

  // ── Production cascading fetches (unchanged) ──
  useEffect(() => {
    if (projectId && entryType === "produccion") {
      fetchProducts(projectId);
      setProductId("");
      setSections([]);
      setComponentSearch("");
    }
  }, [projectId, fetchProducts, entryType]);

  useEffect(() => {
    if (projectId && productId && entryType === "produccion") {
      fetchVariables(projectId, productId);
    }
  }, [projectId, productId, fetchVariables, entryType]);

  useEffect(() => {
    if (variables.length > 0 && productId && entryType === "produccion") {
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
        }))
      );
    }
  }, [variables, productId, workTypeMap, entryType]);

  // ── Dispatch block helpers ──

  const updateBlock = useCallback((blockId: string, patch: Partial<DispatchBlock>) => {
    setBlocks((prev) => prev.map((b) => (b.id === blockId ? { ...b, ...patch } : b)));
  }, []);

  const handleBlockProjectChange = useCallback(
    async (blockId: string, newProjectId: string) => {
      setBlocks((prev) =>
        prev.map((b) =>
          b.id !== blockId
            ? b
            : {
                ...b,
                projectId: newProjectId,
                productId: "",
                products: [],
                variables: [],
                rows: [],
                housesCount: "",
                componentSearch: "",
                stockMap: new Map(),
                stockReady: false,
                loadingProducts: !!newProjectId,
              }
        )
      );

      if (!newProjectId) return;

      // Fetch products + stock in parallel
      const [productsRes, stockResult] = await Promise.all([
        callFunction<Product[]>("getProductsByProjectFn", {
          projectId: newProjectId,
        }).catch(() => ({ data: null, error: "Error" })),
        fetchStockForProject(newProjectId)
          .then((sm) => ({ ok: true as const, sm }))
          .catch(() => ({ ok: false as const, sm: new Map<string, number>() })),
      ]);

      // Guard against race condition: user may have changed project while fetch was in-flight.
      // Only apply if the block still targets the same project we fetched for.
      setBlocks((prev) =>
        prev.map((b) => {
          if (b.id !== blockId || b.projectId !== newProjectId) return b;
          return {
            ...b,
            products: productsRes.data ?? [],
            stockMap: stockResult.sm,
            stockReady: stockResult.ok,
            loadingProducts: false,
          };
        })
      );
    },
    [] // setBlocks is stable — no deps needed
  );

  const handleBlockProductChange = useCallback(
    async (blockId: string, blockProjectId: string, newProductId: string) => {
      setBlocks((prev) =>
        prev.map((b) =>
          b.id !== blockId
            ? b
            : {
                ...b,
                productId: newProductId,
                variables: [],
                rows: [],
                housesCount: "",
                componentSearch: "",
                loadingVariables: !!newProductId && !!blockProjectId,
              }
        )
      );

      if (!newProductId || !blockProjectId) return;

      // callFunction never throws — check error field explicitly
      const res = await callFunction<Variable[]>("getVariablesByProductFn", {
        projectId: blockProjectId,
        productId: newProductId,
      });

      if (res.error) {
        toast.error("Error al cargar componentes de la tipología");
        setBlocks((prev) =>
          prev.map((b) => (b.id !== blockId ? b : { ...b, loadingVariables: false }))
        );
        return;
      }

      const vars = res.data ?? [];

      // Guard against race condition: user may have changed product while fetch was in-flight.
      setBlocks((prev) =>
        prev.map((b) => {
          if (b.id !== blockId || b.productId !== newProductId) return b;
          return { ...b, variables: vars, rows: buildRows(vars), loadingVariables: false };
        })
      );
    },
    [] // setBlocks + toast are stable — no deps needed
  );

  function addBlock() {
    setBlocks((prev) => [...prev, emptyBlock()]);
  }

  function removeBlock(blockId: string) {
    setBlocks((prev) => {
      if (prev.length <= 1) return prev;
      return prev.filter((b) => b.id !== blockId);
    });
  }

  function updateBlockQuantity(blockId: string, variableId: string, value: string) {
    setBlocks((prev) =>
      prev.map((b) =>
        b.id === blockId
          ? {
              ...b,
              rows: b.rows.map((r) =>
                r.variableId === variableId ? { ...r, quantity: value } : r
              ),
            }
          : b
      )
    );
  }

  // ── Production helpers (unchanged) ──

  const filteredSections = useMemo(
    () => sortByNameThenCode(filterByNameOrCode(sections, componentSearch)),
    [sections, componentSearch]
  );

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

  // ── Navigation ──

  function goBack() {
    if (step === "quantities") setStep("project");
    else if (step === "dispatch-blocks") setStep("dispatch-mode");
    else if (step === "project") {
      if (!defaultEntryType) setStep("type");
    } else if (step === "dispatch-mode") {
      if (!defaultEntryType) setStep("type");
    }
  }

  function selectType(type: EntryType) {
    setEntryType(type);
    if (type === "despacho") setStep("dispatch-mode");
    else setStep("project");
  }

  function selectDispatchMode(mode: DispatchMode) {
    setDispatchMode(mode);
    setBlocks([emptyBlock()]);
    setGuideNumber("");
    setStep("dispatch-blocks");
  }

  function goToQuantities() {
    if (!projectId || !productId) {
      toast.error("Selecciona proyecto y tipología");
      return;
    }
    if (entryType === "produccion" && !crewId) {
      toast.error("Selecciona cuadrilla");
      return;
    }
    setStep("quantities");
  }

  // ── Crew inline create ──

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

  // ── Submit ──

  async function handleSubmit() {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setIsSubmitting(true);
    let success = false;

    if (entryType === "produccion") {
      const items: { variableId: string; workTypeId: string; quantity: number }[] = [];
      for (const section of sections) {
        for (const wt of section.workTypes) {
          const qty = Number.parseInt(wt.quantity, 10);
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
        submittingRef.current = false;
        return;
      }
      success = await bulkCreateProduction({
        projectId,
        productId,
        crewId,
        date: dateStr,
        items,
      });
    } else {
      // Dispatch — iterate blocks
      const guide = guideNumber.trim() || undefined;
      const filledBlocks = blocks.filter((b) => {
        if (!b.projectId || !b.productId) return false;
        if (dispatchMode === "complete") {
          return (Number.parseInt(b.housesCount, 10) || 0) > 0;
        }
        return b.rows.some((r) => r.quantity && Number.parseInt(r.quantity, 10) > 0);
      });

      if (filledBlocks.length === 0) {
        toast.error("Ingresa al menos una cantidad en alguna tipología");
        setIsSubmitting(false);
        submittingRef.current = false;
        return;
      }

      let totalCount = 0;
      let allSuccess = true;

      // Call all blocks in parallel — bypass store toasts, show one combined toast
      const results = await Promise.all(
        filledBlocks.map((block) => {
          const payload =
            dispatchMode === "complete"
              ? {
                  projectId: block.projectId,
                  productId: block.productId,
                  date: dateStr,
                  mode: "complete" as const,
                  houses: Number.parseInt(block.housesCount, 10) || 0,
                  guideNumber: guide,
                }
              : {
                  projectId: block.projectId,
                  productId: block.productId,
                  date: dateStr,
                  mode: "panels" as const,
                  items: block.rows
                    .filter((r) => r.quantity && Number.parseInt(r.quantity, 10) > 0)
                    .map((r) => ({
                      variableId: r.variableId,
                      quantity: Number.parseInt(r.quantity, 10),
                    })),
                  guideNumber: guide,
                };
          return callFunction<{ count: number }>("bulkCreateDispatchFn", payload).catch(() => null);
        })
      );

      for (const res of results) {
        if (!res || res.error) {
          allSuccess = false;
          toast.error(res?.error ?? "Error al registrar un bloque de despacho");
        } else {
          totalCount += res.data?.count ?? 0;
        }
      }

      if (allSuccess) {
        toast.success(`${totalCount} despachos registrados`);
        // Refresh store in background
        const dispatchStore = useDispatchStore.getState();
        void dispatchStore.fetchEntries(dispatchStore._lastFilters);
        if (dispatchStore.dashEntries.length > 0) void dispatchStore.fetchDashEntries();
      }

      success = allSuccess;
    }

    setIsSubmitting(false);
    submittingRef.current = false;
    if (success) {
      onSuccess?.();
      onOpenChange(false);
    }
  }

  // ── Titles ──

  function getStepTitle(): string {
    switch (step) {
      case "type":
        return "¿Qué quieres registrar?";
      case "dispatch-mode":
        return "Tipo de despacho";
      case "project":
        return "Producción";
      case "quantities":
        return "Producción";
      case "dispatch-blocks":
        return dispatchMode === "complete" ? "Despacho — Kit completo" : "Despacho — Desglosado";
    }
  }

  // ── Render ──

  return (
    <AnimatedDialog open={open} onOpenChange={onOpenChange} originRect={originRect}>
      <div className="p-0 gap-0 overflow-hidden">
        {/* Header */}
        <div className="px-6 pt-6 pb-4">
          <div className="flex items-center gap-2">
            {step !== "type" && step !== initialStep && (
              <button
                type="button"
                onClick={goBack}
                aria-label="Volver atrás"
                className="size-7 flex items-center justify-center rounded-lg hover:bg-gris transition-colors cursor-pointer -ml-1"
              >
                <IconArrowLeft className="size-4 text-gray-500" />
              </button>
            )}
            <div>
              <h2 className="text-lg font-medium leading-none tracking-tight">{getStepTitle()}</h2>
              <p className="text-sm text-gray-500 font-medium mt-1">
                {format(defaultDate ?? new Date(), "dd/MM/yyyy")}
              </p>
            </div>
          </div>
        </div>

        <div className="px-6 pb-6">
          {/* ── Step: Type selection ── */}
          {step === "type" && (
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => selectType("produccion")}
                className="flex flex-col items-center gap-3 p-6 rounded-xl border border-gray-200 hover:border-gray-300 hover:bg-gris transition-colors cursor-pointer"
              >
                <IconBuildingFactory2 className="size-10 text-purple-500" strokeWidth={1.5} />
                <span className="text-sm font-medium">Producción</span>
              </button>
              <button
                type="button"
                onClick={() => selectType("despacho")}
                className="flex flex-col items-center gap-3 p-6 rounded-xl border border-gray-200 hover:border-gray-300 hover:bg-gris transition-colors cursor-pointer"
              >
                <IconTruckDelivery className="size-10 text-sky-500" strokeWidth={1.5} />
                <span className="text-sm font-medium">Despacho</span>
              </button>
            </div>
          )}

          {/* ── Step: Dispatch mode selection ── */}
          {step === "dispatch-mode" && (
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => selectDispatchMode("complete")}
                className="flex flex-col items-center gap-3 p-6 rounded-xl border border-gray-200 hover:border-gray-300 hover:bg-gris transition-colors cursor-pointer"
              >
                <IconHome className="size-8 text-gray-500" />
                <div className="text-center">
                  <span className="text-sm font-medium block">Kit completo</span>
                  <span className="text-xs text-gray-400 mt-1 block">
                    Componentes + materiales automático
                  </span>
                </div>
              </button>
              <button
                type="button"
                onClick={() => selectDispatchMode("panels")}
                className="flex flex-col items-center gap-3 p-6 rounded-xl border border-gray-200 hover:border-gray-300 hover:bg-gris transition-colors cursor-pointer"
              >
                <IconBox className="size-8 text-gray-500" />
                <div className="text-center">
                  <span className="text-sm font-medium block">Desglosado</span>
                  <span className="text-xs text-gray-400 mt-1 block">
                    Cantidades individuales por ítem
                  </span>
                </div>
              </button>
            </div>
          )}

          {/* ── Step: Production — project selection ── */}
          {step === "project" && entryType === "produccion" && (
            <div className="space-y-4">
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
                  value={productId}
                  onValueChange={setProductId}
                  onCreateNavigate={() => {
                    onOpenChange(false);
                    window.location.href = `/dash/proyectos/${projectId}`;
                  }}
                />
              )}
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
              <Button
                onClick={goToQuantities}
                disabled={!projectId || !productId || !crewId}
                className="w-full cursor-pointer"
              >
                Siguiente
              </Button>
            </div>
          )}

          {/* ── Step: Production — quantities ── */}
          {step === "quantities" && entryType === "produccion" && (
            <div className="space-y-4">
              <div className="space-y-3">
                {sections.length > 0 && (
                  <ComponentSearch value={componentSearch} onChange={setComponentSearch} />
                )}
                <div className="max-h-96 overflow-y-auto hide-scrollbar px-1 space-y-2">
                  {filteredSections.map((section) => {
                    const isCollapsed = collapsedVars.has(section.variableId);
                    const filledCount = section.workTypes.filter(
                      (wt) => Number.parseInt(wt.quantity, 10) > 0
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
                  {sections.length === 0 && (
                    <p className="text-sm text-gray-400 text-center py-4">
                      No hay componentes configurados para esta tipología
                    </p>
                  )}
                  {sections.length > 0 && filteredSections.length === 0 && (
                    <p className="text-sm text-gray-400 text-center py-4">
                      Sin resultados para &quot;{componentSearch}&quot;
                    </p>
                  )}
                </div>
              </div>
              <Button
                onClick={handleSubmit}
                disabled={isSubmitting}
                className="w-full cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Guardando...
                  </>
                ) : (
                  "Guardar"
                )}
              </Button>
            </div>
          )}

          {/* ── Step: Dispatch multi-block ── */}
          {step === "dispatch-blocks" && (
            <div className="space-y-4">
              {/* Guide number — top */}
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-gray-600">N° de guía</Label>
                <Input
                  variant="gris"
                  placeholder="Ej: 001234"
                  value={guideNumber}
                  onChange={(e) => setGuideNumber(e.target.value)}
                />
              </div>

              {/* Blocks */}
              <div className="max-h-104 overflow-y-auto hide-scrollbar space-y-3">
                {blocks.map((block, idx) => (
                  <DispatchBlockCard
                    key={block.id}
                    block={block}
                    index={idx}
                    mode={dispatchMode!}
                    projects={activeProjects}
                    canRemove={blocks.length > 1}
                    onProjectChange={(pid) => handleBlockProjectChange(block.id, pid)}
                    onProductChange={(pid) =>
                      handleBlockProductChange(block.id, block.projectId, pid)
                    }
                    onQuantityChange={(vid, val) => updateBlockQuantity(block.id, vid, val)}
                    onHousesChange={(val) => updateBlock(block.id, { housesCount: val })}
                    onSearchChange={(val) => updateBlock(block.id, { componentSearch: val })}
                    onToggleCollapse={() => updateBlock(block.id, { collapsed: !block.collapsed })}
                    onRemove={() => removeBlock(block.id)}
                    onCloseDialog={() => onOpenChange(false)}
                  />
                ))}
              </div>

              {/* Add block button */}
              <button
                type="button"
                onClick={addBlock}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-dashed border-gray-300 hover:border-gray-400 hover:bg-gris transition-colors cursor-pointer"
              >
                <IconPlus className="size-4 text-gray-400" />
                <span className="text-sm font-medium text-gray-500">Agregar otra tipología</span>
              </button>

              {/* Submit */}
              <Button
                onClick={handleSubmit}
                disabled={isSubmitting}
                className="w-full cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Guardando...
                  </>
                ) : (
                  "Guardar despacho"
                )}
              </Button>
            </div>
          )}
        </div>
      </div>
    </AnimatedDialog>
  );
}

// ─── DispatchBlockCard ─────────────────────────────────────

interface DispatchBlockCardProps {
  block: DispatchBlock;
  index: number;
  mode: DispatchMode;
  projects: Project[];
  canRemove: boolean;
  onProjectChange: (projectId: string) => void;
  onProductChange: (productId: string) => void;
  onQuantityChange: (variableId: string, value: string) => void;
  onHousesChange: (value: string) => void;
  onSearchChange: (value: string) => void;
  onToggleCollapse: () => void;
  onRemove: () => void;
  onCloseDialog: () => void;
}

function DispatchBlockCard({
  block,
  index,
  mode,
  projects,
  canRemove,
  onProjectChange,
  onProductChange,
  onQuantityChange,
  onHousesChange,
  onSearchChange,
  onToggleCollapse,
  onRemove,
  onCloseDialog,
}: DispatchBlockCardProps) {
  const housesParsed = Number.parseInt(block.housesCount, 10) || 0;

  const completePreview = useMemo(() => {
    if (mode !== "complete" || housesParsed <= 0) return [];
    return block.rows.map((r) => ({
      ...r,
      calculatedQty: r.requiredPerUnit * housesParsed,
    }));
  }, [block.rows, housesParsed, mode]);

  const filteredComponents = useMemo(
    () =>
      sortByNameThenCode(
        filterByNameOrCode(
          block.rows.filter((r) => r.kind === "component"),
          block.componentSearch
        )
      ),
    [block.rows, block.componentSearch]
  );

  const filteredMaterials = useMemo(
    () =>
      sortByNameThenCode(
        filterByNameOrCode(
          block.rows.filter((r) => r.kind === "material"),
          block.componentSearch
        )
      ),
    [block.rows, block.componentSearch]
  );

  const selectedProject = projects.find((p) => p.id === block.projectId);
  const selectedProduct = block.products.find((p) => p.id === block.productId);
  const hasData = block.projectId && block.productId;

  return (
    <div className="rounded-xl border border-gray-200 overflow-hidden">
      {/* Block header */}
      <div className="flex items-center gap-2 px-3 py-2 bg-gray-50/80">
        <button
          type="button"
          onClick={onToggleCollapse}
          className="flex items-center gap-2 flex-1 min-w-0 cursor-pointer"
        >
          <IconChevronDown
            className={`size-4 text-gray-400 transition-transform shrink-0 ${block.collapsed ? "-rotate-90" : ""}`}
          />
          <span className="text-sm font-medium text-gray-700 truncate">
            {hasData
              ? `${selectedProject?.name ?? ""} — ${selectedProduct?.name ?? ""}`
              : `Tipología ${index + 1}`}
          </span>
        </button>
        {canRemove && (
          <button
            type="button"
            onClick={onRemove}
            className="size-6 flex items-center justify-center rounded-md hover:bg-gray-200 transition-colors cursor-pointer shrink-0"
            aria-label="Eliminar bloque"
          >
            <IconTrash className="size-3.5 text-gray-400" />
          </button>
        )}
      </div>

      {/* Block content */}
      {!block.collapsed && (
        <div className="px-3 pb-3 pt-2 space-y-3">
          {/* Project + Product selects */}
          <ProjectSelect
            projects={projects}
            value={block.projectId}
            onValueChange={onProjectChange}
            onCreateNavigate={() => {
              onCloseDialog();
              window.location.href = "/dash/proyectos";
            }}
          />
          {block.projectId && (
            <ProductSelect
              products={block.products}
              value={block.productId}
              onValueChange={onProductChange}
              onCreateNavigate={() => {
                onCloseDialog();
                window.location.href = `/dash/proyectos/${block.projectId}`;
              }}
            />
          )}

          {/* Loading state */}
          {(block.loadingProducts || block.loadingVariables) && (
            <div className="flex items-center justify-center py-3">
              <Loader2 className="size-4 animate-spin text-gray-400" />
            </div>
          )}

          {/* Complete mode — houses input + preview */}
          {mode === "complete" &&
            block.productId &&
            block.rows.length > 0 &&
            !block.loadingVariables && (
              <>
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-gray-600">
                    Cantidad de tipologías
                  </Label>
                  <Input
                    variant="gris"
                    type="number"
                    step={1}
                    min={1}
                    placeholder="Ej: 2"
                    value={block.housesCount}
                    onChange={(e) => onHousesChange(e.target.value)}
                    onWheel={(e) => e.currentTarget.blur()}
                    className="text-center text-lg"
                  />
                </div>
                {housesParsed > 0 && completePreview.length > 0 && (
                  <div className="space-y-2">
                    {completePreview.some((i) => i.kind === "component") && (
                      <>
                        <p className="text-xs font-medium text-gray-500">
                          Componentes ({housesParsed}{" "}
                          {housesParsed === 1 ? "tipología" : "tipologías"})
                        </p>
                        <div className="bg-gris rounded-xl p-3 space-y-1.5">
                          {sortByNameThenCode(completePreview)
                            .filter((i) => i.kind === "component")
                            .map((item) => {
                              const stock = block.stockMap.get(item.variableId) ?? 0;
                              const overStock = block.stockReady && item.calculatedQty > stock;
                              return (
                                <div
                                  key={item.variableId}
                                  className="flex items-center justify-between"
                                >
                                  <span className="text-sm font-medium text-gray-600">
                                    {item.variableCode} — {item.variableName}
                                  </span>
                                  <div className="flex items-center gap-2">
                                    {block.stockReady && (
                                      <span
                                        className={`text-xs font-medium ${
                                          overStock ? "text-red-500" : "text-gray-400"
                                        }`}
                                      >
                                        Stock: {stock}
                                      </span>
                                    )}
                                    <span className="text-sm font-medium">
                                      {item.calculatedQty}
                                    </span>
                                  </div>
                                </div>
                              );
                            })}
                        </div>
                      </>
                    )}
                    {completePreview.some((i) => i.kind === "material") && (
                      <>
                        <p className="text-xs font-medium text-gray-500 mt-3">Materiales</p>
                        <div className="bg-gris rounded-xl p-3 space-y-1.5">
                          {sortByNameThenCode(completePreview)
                            .filter((i) => i.kind === "material")
                            .map((item) => (
                              <div
                                key={item.variableId}
                                className="flex items-center justify-between"
                              >
                                <span className="text-sm font-medium text-gray-600">
                                  {item.variableCode} — {item.variableName}
                                </span>
                                <span className="text-sm font-medium">{item.calculatedQty}</span>
                              </div>
                            ))}
                        </div>
                      </>
                    )}
                  </div>
                )}
              </>
            )}

          {/* Panels mode — editable rows */}
          {mode === "panels" &&
            block.productId &&
            block.rows.length > 0 &&
            !block.loadingVariables && (
              <div className="space-y-2">
                {block.rows.length > 4 && (
                  <ComponentSearch value={block.componentSearch} onChange={onSearchChange} />
                )}
                <div className="max-h-60 overflow-y-auto hide-scrollbar space-y-1">
                  {filteredComponents.length > 0 && (
                    <div>
                      <p className="text-xs font-medium text-gray-500 mb-1">Componentes</p>
                      <div className="divide-y divide-gray-100">
                        {filteredComponents.map((row) => {
                          const stock = block.stockMap.get(row.variableId) ?? 0;
                          const qty = Number.parseInt(row.quantity, 10) || 0;
                          const overStock = block.stockReady && qty > stock;
                          return (
                            <div key={row.variableId} className="flex items-center gap-3 py-2.5">
                              <div className="flex flex-col min-w-0 flex-1">
                                <span className="text-sm font-medium text-gray-800 truncate">
                                  {row.variableName}
                                </span>
                                <span className="text-xs font-medium text-gray-400">
                                  {row.variableCode}
                                </span>
                              </div>
                              {block.stockReady && (
                                <span
                                  className={`text-xs font-medium shrink-0 ${
                                    overStock ? "text-red-500" : "text-gray-400"
                                  }`}
                                >
                                  Stock: {stock}
                                </span>
                              )}
                              <Input
                                variant="gris"
                                type="number"
                                step={1}
                                min={0}
                                placeholder="0"
                                value={row.quantity}
                                onChange={(e) => onQuantityChange(row.variableId, e.target.value)}
                                onWheel={(e) => e.currentTarget.blur()}
                                className="w-20 text-center shrink-0"
                              />
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                  {filteredComponents.length > 0 && filteredMaterials.length > 0 && (
                    <div className="border-t border-gray-200 my-2" />
                  )}
                  {filteredMaterials.length > 0 && (
                    <div>
                      <p className="text-xs font-medium text-gray-500 mb-1">Materiales</p>
                      <div className="divide-y divide-gray-100">
                        {filteredMaterials.map((row) => (
                          <div key={row.variableId} className="flex items-center gap-3 py-2.5">
                            <div className="flex flex-col min-w-0 flex-1">
                              <span className="text-sm font-medium text-gray-800 truncate">
                                {row.variableName}
                              </span>
                              <span className="text-xs font-medium text-gray-400">
                                {row.variableCode}
                              </span>
                            </div>
                            <Input
                              variant="gris"
                              type="number"
                              step={1}
                              min={0}
                              placeholder="0"
                              value={row.quantity}
                              onChange={(e) => onQuantityChange(row.variableId, e.target.value)}
                              onWheel={(e) => e.currentTarget.blur()}
                              className="w-20 text-center shrink-0"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  {block.rows.length > 0 &&
                    filteredComponents.length === 0 &&
                    filteredMaterials.length === 0 && (
                      <p className="text-sm text-gray-400 text-center py-4">
                        Sin resultados para &quot;{block.componentSearch}&quot;
                      </p>
                    )}
                </div>
              </div>
            )}

          {/* Empty state */}
          {block.productId && block.rows.length === 0 && !block.loadingVariables && (
            <p className="text-sm text-gray-400 text-center py-3">
              Sin componentes configurados para esta tipología
            </p>
          )}
        </div>
      )}
    </div>
  );
}
