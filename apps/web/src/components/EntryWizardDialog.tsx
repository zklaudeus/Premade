"use client";

import { useCrewStore } from "@/stores/crew-store";
import { useProductStore } from "@/stores/product-store";
import { useProductionStore } from "@/stores/production-store";
import { useDispatchStore } from "@/stores/dispatch-store";
import { useProjectStore } from "@/stores/project-store";
import { useVariableStore } from "@/stores/variable-store";
import { Button } from "@premade/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@premade/ui/components/dialog";
import { Input } from "@premade/ui/components/input";
import { Label } from "@premade/ui/components/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@premade/ui/components/select";
import { IconArrowLeft, IconHammer, IconTruck } from "@tabler/icons-react";
import { format } from "date-fns";
import { Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

type EntryType = "produccion" | "despacho";
type Step = "type" | "project" | "quantities";

interface EntryWizardDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultDate?: Date;
  onSuccess?: () => void;
}

interface QuantityRow {
  variableId: string;
  variableName: string;
  variableCode: string;
  quantity: string;
}

export function EntryWizardDialog({
  open,
  onOpenChange,
  defaultDate,
  onSuccess,
}: EntryWizardDialogProps) {
  const { projects } = useProjectStore();
  const { products, fetchProducts } = useProductStore();
  const { variables, fetchVariables } = useVariableStore();
  const { crews } = useCrewStore();
  const { bulkCreateEntries: bulkCreateProduction } = useProductionStore();
  const { createEntry: createDispatch } = useDispatchStore();

  const [step, setStep] = useState<Step>("type");
  const [entryType, setEntryType] = useState<EntryType | null>(null);
  const [projectId, setProjectId] = useState("");
  const [productId, setProductId] = useState("");
  const [crewId, setCrewId] = useState("");
  const [rows, setRows] = useState<QuantityRow[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const dateStr = defaultDate ? format(defaultDate, "yyyy-MM-dd") : format(new Date(), "yyyy-MM-dd");

  // Reset on close
  useEffect(() => {
    if (!open) {
      setStep("type");
      setEntryType(null);
      setProjectId("");
      setProductId("");
      setCrewId("");
      setRows([]);
    }
  }, [open]);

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

  // Auto-populate rows when variables load
  useEffect(() => {
    if (variables.length > 0 && productId) {
      setRows(
        variables.map((v) => ({
          variableId: v.id,
          variableName: v.name,
          variableCode: v.code,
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
    else if (step === "project") setStep("type");
  }

  function selectType(type: EntryType) {
    setEntryType(type);
    setStep("project");
  }

  function goToQuantities() {
    if (!projectId || !productId) {
      toast.error("Selecciona proyecto y producto");
      return;
    }
    if (entryType === "produccion" && !crewId) {
      toast.error("Selecciona cuadrilla");
      return;
    }
    setStep("quantities");
  }

  async function handleSubmit() {
    const items = rows
      .filter((r) => r.quantity && Number.parseInt(r.quantity, 10) > 0)
      .map((r) => ({
        variableId: r.variableId,
        quantity: Number.parseInt(r.quantity, 10),
      }));

    if (items.length === 0) {
      toast.error("Ingresa al menos una cantidad");
      return;
    }

    setIsSubmitting(true);

    let success = false;

    if (entryType === "produccion") {
      success = await bulkCreateProduction({
        projectId,
        productId,
        crewId,
        date: dateStr,
        items,
      });
    } else {
      // Dispatch — create one entry per variable
      for (const item of items) {
        success = await createDispatch({
          projectId,
          productId,
          variableId: item.variableId,
          date: dateStr,
          quantity: item.quantity,
        });
        if (!success) break;
      }
    }

    setIsSubmitting(false);
    if (success) {
      onSuccess?.();
      onOpenChange(false);
    }
  }

  const selectedProject = projects.find((p) => p.id === projectId);
  const stepTitles: Record<Step, string> = {
    type: "¿Qué quieres registrar?",
    project: entryType === "produccion" ? "Producción" : "Despacho",
    quantities: `Cantidades — ${selectedProject?.name ?? ""}`,
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[28rem] p-0 gap-0 overflow-hidden">
        <DialogHeader className="px-6 pt-6 pb-4">
          <div className="flex items-center gap-2">
            {step !== "type" && (
              <button
                type="button"
                onClick={goBack}
                className="size-7 flex items-center justify-center rounded-lg hover:bg-gris transition-colors cursor-pointer -ml-1"
              >
                <IconArrowLeft className="size-4 text-gray-500" />
              </button>
            )}
            <div>
              <DialogTitle className="text-lg font-semibold">
                {stepTitles[step]}
              </DialogTitle>
              <DialogDescription className="text-sm text-gray-500">
                {format(defaultDate ?? new Date(), "dd/MM/yyyy")}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="px-6 pb-6">
          {/* Step 1: Type selection */}
          {step === "type" && (
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => selectType("produccion")}
                className="flex flex-col items-center gap-3 p-6 rounded-xl border border-gray-200 hover:border-gray-300 hover:bg-gris transition-colors cursor-pointer"
              >
                <IconHammer className="size-8 text-gray-500" />
                <span className="text-sm font-semibold">Producción</span>
              </button>
              <button
                type="button"
                onClick={() => selectType("despacho")}
                className="flex flex-col items-center gap-3 p-6 rounded-xl border border-gray-200 hover:border-gray-300 hover:bg-gris transition-colors cursor-pointer"
              >
                <IconTruck className="size-8 text-gray-500" />
                <span className="text-sm font-semibold">Despacho</span>
              </button>
            </div>
          )}

          {/* Step 2: Project selection */}
          {step === "project" && (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-gray-600">Proyecto</Label>
                <Select value={projectId} onValueChange={setProjectId}>
                  <SelectTrigger variant="gris">
                    <SelectValue placeholder="Seleccionar proyecto" />
                  </SelectTrigger>
                  <SelectContent>
                    {projects
                      .filter((p) => p.status === "active")
                      .map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>

              {projectId && (
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-gray-600">Producto</Label>
                  <Select value={productId} onValueChange={setProductId}>
                    <SelectTrigger variant="gris">
                      <SelectValue placeholder="Seleccionar producto" />
                    </SelectTrigger>
                    <SelectContent>
                      {products.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {entryType === "produccion" && projectId && (
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-gray-600">Cuadrilla</Label>
                  <Select value={crewId} onValueChange={setCrewId}>
                    <SelectTrigger variant="gris">
                      <SelectValue placeholder="Seleccionar cuadrilla" />
                    </SelectTrigger>
                    <SelectContent>
                      {crews
                        .filter((c) => c.status === "active")
                        .map((c) => (
                          <SelectItem key={c.id} value={c.id}>
                            {c.name}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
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
              <div className="space-y-2 max-h-[20rem] overflow-y-auto hide-scrollbar">
                {rows.map((row) => (
                  <div key={row.variableId} className="flex items-center gap-3">
                    <span className="text-sm font-semibold text-gray-700 w-20 shrink-0">
                      {row.variableCode}
                    </span>
                    <span className="text-sm font-semibold text-gray-500 flex-1 truncate">
                      {row.variableName}
                    </span>
                    <Input
                      variant="gris"
                      type="number"
                      min={0}
                      placeholder="0"
                      value={row.quantity}
                      onChange={(e) => updateQuantity(row.variableId, e.target.value)}
                      className="w-20 text-center"
                    />
                  </div>
                ))}
                {rows.length === 0 && (
                  <p className="text-sm text-gray-400 text-center py-4">
                    No hay variables configuradas para este producto
                  </p>
                )}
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
        </div>
      </DialogContent>
    </Dialog>
  );
}
