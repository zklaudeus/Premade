"use client";

import { callFunction } from "@/lib/firebase/functions";
import { useCrewStore } from "@/stores/crew-store";
import { useDispatchStore } from "@/stores/dispatch-store";
import { useProductStore } from "@/stores/product-store";
import { useProductionStore } from "@/stores/production-store";
import { useProjectStore } from "@/stores/project-store";
import { useVariableStore } from "@/stores/variable-store";
import type { DispatchEntry, ProductionEntry } from "@premade/types";
import { Button } from "@premade/ui/components/button";
import { Input } from "@premade/ui/components/input";
import { Label } from "@premade/ui/components/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@premade/ui/components/select";
import {
  IconArrowLeft,
  IconBox,
  IconBuildingFactory2,
  IconHome,
  IconPlus,
  IconTruckDelivery,
} from "@tabler/icons-react";
import { format } from "date-fns";
import { Loader2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { AnimatedDialog } from "./AnimatedDialog";

type EntryType = "produccion" | "despacho";
type DispatchMode = "complete" | "panels";
type Step = "type" | "dispatch-mode" | "project" | "quantities";

interface EntryWizardDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultDate?: Date;
  defaultEntryType?: EntryType;
  onSuccess?: () => void;
  originRect?: DOMRect | null;
}

interface QuantityRow {
  variableId: string;
  variableName: string;
  variableCode: string;
  requiredPerUnit: number;
  quantity: string;
}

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
  const { bulkCreateEntries: bulkCreateProduction } = useProductionStore();
  const { bulkCreateEntries: bulkCreateDispatch } = useDispatchStore();

  const initialStep: Step = defaultEntryType
    ? defaultEntryType === "despacho"
      ? "dispatch-mode"
      : "project"
    : "type";
  const [step, setStep] = useState<Step>(initialStep);
  const [entryType, setEntryType] = useState<EntryType | null>(defaultEntryType ?? null);
  const [dispatchMode, setDispatchMode] = useState<DispatchMode | null>(null);
  const [projectId, setProjectId] = useState("");
  const [productId, setProductId] = useState("");
  const [crewId, setCrewId] = useState("");
  const [housesCount, setHousesCount] = useState("");
  const [rows, setRows] = useState<QuantityRow[]>([]);
  const [guideNumber, setGuideNumber] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [stockMap, setStockMap] = useState<Map<string, number>>(new Map());
  const [newCrewName, setNewCrewName] = useState("");
  const [creatingCrew, setCreatingCrew] = useState(false);

  const dateStr = defaultDate
    ? format(defaultDate, "yyyy-MM-dd")
    : format(new Date(), "yyyy-MM-dd");

  // Calculated panel preview for "complete" mode
  const housesParsed = Number.parseInt(housesCount, 10) || 0;
  const completePreview = useMemo(() => {
    if (dispatchMode !== "complete" || housesParsed <= 0) return [];
    return rows.map((r) => ({
      ...r,
      calculatedQty: r.requiredPerUnit * housesParsed,
    }));
  }, [rows, housesParsed, dispatchMode]);

  // Reset on close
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
      setHousesCount("");
      setRows([]);
      setGuideNumber("");
      setStockMap(new Map());
    }
  }, [open, defaultEntryType]);

  // Cascade: project → products
  useEffect(() => {
    if (projectId) {
      fetchProducts(projectId);
      setProductId("");
      setRows([]);
    }
  }, [projectId, fetchProducts]);

  // Cascade: product → variables → rows
  useEffect(() => {
    if (projectId && productId) {
      fetchVariables(projectId, productId);
    }
  }, [projectId, productId, fetchVariables]);

  useEffect(() => {
    if (!projectId || entryType !== "despacho") return;
    (async () => {
      const [prodRes, dispRes] = await Promise.all([
        callFunction<ProductionEntry[]>("getProductionEntriesFn", { projectId }),
        callFunction<DispatchEntry[]>("getDispatchEntriesFn", { projectId }),
      ]);
      const prodEntries = prodRes.data ?? [];
      const dispEntries = dispRes.data ?? [];
      const map = new Map<string, number>();
      for (const e of prodEntries) map.set(e.variableId, (map.get(e.variableId) ?? 0) + e.quantity);
      for (const e of dispEntries) map.set(e.variableId, (map.get(e.variableId) ?? 0) - e.quantity);
      setStockMap(map);
    })();
  }, [projectId, entryType]);

  // Auto-populate rows when variables load
  useEffect(() => {
    if (variables.length > 0 && productId) {
      setRows(
        variables.map((v) => ({
          variableId: v.id,
          variableName: v.name,
          variableCode: v.code,
          requiredPerUnit: v.requiredPerUnit,
          quantity: "",
        }))
      );
    }
  }, [variables, productId]);

  function updateQuantity(variableId: string, value: string) {
    setRows((prev) =>
      prev.map((r) => (r.variableId === variableId ? { ...r, quantity: value } : r))
    );
  }

  function goBack() {
    if (step === "quantities") setStep("project");
    else if (step === "project") {
      if (entryType === "despacho") setStep("dispatch-mode");
      else if (!defaultEntryType) setStep("type");
    } else if (step === "dispatch-mode") {
      if (!defaultEntryType) setStep("type");
    }
  }

  async function handleCreateCrew() {
    const trimmed = newCrewName.trim();
    if (!trimmed || creatingCrew) return;
    setCreatingCrew(true);
    const success = await createCrew({ name: trimmed });
    setCreatingCrew(false);
    if (success) {
      setNewCrewName("");
      // Auto-select newly created crew
      const { crews: updated } = useCrewStore.getState();
      const created = updated.find((c) => c.name === trimmed);
      if (created) setCrewId(created.id);
      toast.success("Cuadrilla creada");
    }
  }

  function selectType(type: EntryType) {
    setEntryType(type);
    if (type === "despacho") {
      setStep("dispatch-mode");
    } else {
      setStep("project");
    }
  }

  function selectDispatchMode(mode: DispatchMode) {
    setDispatchMode(mode);
    setStep("project");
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

  async function handleSubmit() {
    setIsSubmitting(true);
    let success = false;

    if (entryType === "produccion") {
      const items = rows
        .filter((r) => r.quantity && Number.parseInt(r.quantity, 10) > 0)
        .map((r) => ({
          variableId: r.variableId,
          quantity: Number.parseInt(r.quantity, 10),
        }));

      if (items.length === 0) {
        toast.error("Ingresa al menos una cantidad");
        setIsSubmitting(false);
        return;
      }

      success = await bulkCreateProduction({
        projectId,
        productId,
        crewId,
        date: dateStr,
        items,
      });
    } else if (dispatchMode === "complete") {
      // Casa completa — send houses count, backend calculates panels
      if (housesParsed <= 0) {
        toast.error("Ingresa la cantidad de tipologías");
        setIsSubmitting(false);
        return;
      }

      success = await bulkCreateDispatch({
        projectId,
        productId,
        date: dateStr,
        mode: "complete",
        houses: housesParsed,
        guideNumber: guideNumber.trim() || undefined,
      });
    } else {
      // Paneles individuales
      const items = rows
        .filter((r) => r.quantity && Number.parseInt(r.quantity, 10) > 0)
        .map((r) => ({
          variableId: r.variableId,
          quantity: Number.parseInt(r.quantity, 10),
        }));

      if (items.length === 0) {
        toast.error("Ingresa al menos una cantidad");
        setIsSubmitting(false);
        return;
      }

      success = await bulkCreateDispatch({
        projectId,
        productId,
        date: dateStr,
        mode: "panels",
        items,
        guideNumber: guideNumber.trim() || undefined,
      });
    }

    setIsSubmitting(false);
    if (success) {
      onSuccess?.();
      onOpenChange(false);
    }
  }

  const selectedProject = projects.find((p) => p.id === projectId);

  function getStepTitle(): string {
    switch (step) {
      case "type":
        return "¿Qué quieres registrar?";
      case "dispatch-mode":
        return "Tipo de despacho";
      case "project":
        return entryType === "produccion" ? "Producción" : "Despacho";
      case "quantities":
        if (entryType === "despacho" && dispatchMode === "complete") {
          return `Tipologías — ${selectedProject?.name ?? ""}`;
        }
        return `Cantidades — ${selectedProject?.name ?? ""}`;
    }
  }

  const activeProjects = projects.filter((p) => p.status === "active");
  const activeCrews = crews.filter((c) => c.status === "active");

  return (
    <AnimatedDialog open={open} onOpenChange={onOpenChange} originRect={originRect}>
      <div className="p-0 gap-0 overflow-hidden">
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
          {/* Step 1: Type selection */}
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

          {/* Step 1.5: Dispatch mode selection */}
          {step === "dispatch-mode" && (
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => selectDispatchMode("complete")}
                className="flex flex-col items-center gap-3 p-6 rounded-xl border border-gray-200 hover:border-gray-300 hover:bg-gris transition-colors cursor-pointer"
              >
                <IconHome className="size-8 text-gray-500" />
                <div className="text-center">
                  <span className="text-sm font-medium block">Tipología completa</span>
                  <span className="text-xs text-gray-400 mt-1 block">
                    Calcula componentes automáticamente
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
                  <span className="text-sm font-medium block">Componentes individuales</span>
                  <span className="text-xs text-gray-400 mt-1 block">
                    Ingresa cantidades por componente
                  </span>
                </div>
              </button>
            </div>
          )}

          {/* Step 2: Project selection */}
          {step === "project" && (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-gray-600">Proyecto</Label>
                <Select
                  value={projectId}
                  onValueChange={(v) => {
                    if (v === "__create__") {
                      onOpenChange(false);
                      window.location.href = "/dash/proyectos";
                    } else setProjectId(v);
                  }}
                >
                  <SelectTrigger variant="gris">
                    <SelectValue placeholder="Seleccionar proyecto" />
                  </SelectTrigger>
                  <SelectContent>
                    {activeProjects.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.name}
                      </SelectItem>
                    ))}
                    <SelectItem value="__create__" className="text-gray-500">
                      <span className="flex items-center gap-1.5">
                        <IconPlus className="size-3.5" /> Crear proyecto
                      </span>
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {projectId && (
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-gray-600">Tipología</Label>
                  <Select
                    value={productId}
                    onValueChange={(v) => {
                      if (v === "__create__") {
                        onOpenChange(false);
                        window.location.href = `/dash/proyectos/${projectId}`;
                      } else setProductId(v);
                    }}
                  >
                    <SelectTrigger variant="gris">
                      <SelectValue placeholder="Seleccionar tipología" />
                    </SelectTrigger>
                    <SelectContent>
                      {products.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name}
                        </SelectItem>
                      ))}
                      <SelectItem value="__create__" className="text-gray-500">
                        <span className="flex items-center gap-1.5">
                          <IconPlus className="size-3.5" /> Crear tipología
                        </span>
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}

              {entryType === "produccion" && projectId && (
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-gray-600">Cuadrilla</Label>
                  {activeCrews.length === 0 ? (
                    <div className="flex items-center gap-2">
                      <Input
                        variant="gris"
                        placeholder="Nombre de la cuadrilla"
                        value={newCrewName}
                        onChange={(e) => setNewCrewName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleCreateCrew();
                          }
                        }}
                        disabled={creatingCrew}
                      />
                      <Button
                        type="button"
                        size="sm"
                        onClick={handleCreateCrew}
                        disabled={creatingCrew || !newCrewName.trim()}
                        className="cursor-pointer shrink-0"
                      >
                        {creatingCrew ? (
                          <Loader2 className="size-4 animate-spin" />
                        ) : (
                          <>
                            <IconPlus className="size-4" /> Crear
                          </>
                        )}
                      </Button>
                    </div>
                  ) : (
                    <Select value={crewId} onValueChange={setCrewId}>
                      <SelectTrigger variant="gris">
                        <SelectValue placeholder="Seleccionar cuadrilla" />
                      </SelectTrigger>
                      <SelectContent>
                        {activeCrews.map((c) => (
                          <SelectItem key={c.id} value={c.id}>
                            {c.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </div>
              )}

              <Button
                onClick={goToQuantities}
                disabled={!projectId || !productId || (entryType === "produccion" && !crewId)}
                className="w-full cursor-pointer"
              >
                Siguiente
              </Button>
            </div>
          )}

          {/* Step 3: Quantities */}
          {step === "quantities" && (
            <div className="space-y-4">
              {/* Casa completa mode — houses input + preview */}
              {entryType === "despacho" && dispatchMode === "complete" && (
                <>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium text-gray-600">
                      Cantidad de tipologías
                    </Label>
                    <Input
                      variant="gris"
                      type="number"
                      min={1}
                      placeholder="Ej: 2"
                      value={housesCount}
                      onChange={(e) => setHousesCount(e.target.value)}
                      className="text-center text-lg"
                    />
                  </div>

                  {housesParsed > 0 && completePreview.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-xs font-medium text-gray-500">
                        Componentes a despachar ({housesParsed}{" "}
                        {housesParsed === 1 ? "tipología" : "tipologías"})
                      </p>
                      <div className="bg-gris rounded-xl p-3 space-y-1.5">
                        {completePreview.map((item) => {
                          const stock = stockMap.get(item.variableId) ?? 0;
                          const overStock = item.calculatedQty > stock;
                          return (
                            <div
                              key={item.variableId}
                              className="flex items-center justify-between"
                            >
                              <span className="text-sm font-medium text-gray-600">
                                {item.variableCode} — {item.variableName}
                              </span>
                              <div className="flex items-center gap-2">
                                <span
                                  className={`text-xs font-medium ${overStock ? "text-red-500" : "text-gray-400"}`}
                                >
                                  Stock: {stock}
                                </span>
                                <span className="text-sm font-medium">{item.calculatedQty}</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {rows.length === 0 && (
                    <p className="text-sm text-gray-400 text-center py-4">
                      No hay componentes configurados para esta tipología
                    </p>
                  )}
                </>
              )}

              {/* Production or Componentes mode — editable rows */}
              {(entryType === "produccion" || dispatchMode === "panels") && (
                <div className="divide-y divide-gray-100 max-h-[20rem] overflow-y-auto hide-scrollbar px-1">
                  {rows.map((row) => {
                    const stock =
                      entryType === "despacho" ? (stockMap.get(row.variableId) ?? 0) : null;
                    const qty = Number.parseInt(row.quantity, 10) || 0;
                    const overStock = stock !== null && qty > stock;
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
                        {stock !== null && (
                          <span
                            className={`text-xs font-medium shrink-0 ${overStock ? "text-red-500" : "text-gray-400"}`}
                          >
                            Stock: {stock}
                          </span>
                        )}
                        <Input
                          variant="gris"
                          type="number"
                          min={0}
                          placeholder="0"
                          value={row.quantity}
                          onChange={(e) => updateQuantity(row.variableId, e.target.value)}
                          className="w-20 text-center shrink-0"
                        />
                      </div>
                    );
                  })}
                  {rows.length === 0 && (
                    <p className="text-sm text-gray-400 text-center py-4">
                      No hay componentes configurados para esta tipología
                    </p>
                  )}
                </div>
              )}

              {/* Dispatch extra fields: N° Guía + Facturado */}
              {entryType === "despacho" && (
                <div className="space-y-3 pt-2 border-t border-gray-200">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium text-gray-600">N° de guía</Label>
                    <Input
                      variant="gris"
                      placeholder="Ej: 001234"
                      value={guideNumber}
                      onChange={(e) => setGuideNumber(e.target.value)}
                    />
                  </div>
                </div>
              )}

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
        </div>
      </div>
    </AnimatedDialog>
  );
}
