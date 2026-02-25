"use client";

import { useCrewStore } from "@/stores/crew-store";
import { useProductStore } from "@/stores/product-store";
import { useProductionStore } from "@/stores/production-store";
import { useProjectStore } from "@/stores/project-store";
import { useVariableStore } from "@/stores/variable-store";
import { useWorkTypeStore } from "@/stores/work-type-store";
import { Button } from "@premade/ui/components/button";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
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
import { IconPlus, IconTrash } from "@tabler/icons-react";
import { format } from "date-fns";
import { Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

interface ProduccionDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

interface BulkRow {
  variableId: string;
  quantity: string;
}

export function ProduccionDrawer({ open, onOpenChange, onSuccess }: ProduccionDrawerProps) {
  const { projects } = useProjectStore();
  const { products, fetchProducts } = useProductStore();
  const { variables, fetchVariables } = useVariableStore();
  const { crews } = useCrewStore();
  const { workTypes } = useWorkTypeStore();
  const { createEntry, bulkCreateEntries } = useProductionStore();

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [projectId, setProjectId] = useState("");
  const [productId, setProductId] = useState("");
  const [crewId, setCrewId] = useState("");
  const [workTypeId, _setWorkTypeId] = useState("");
  const [date, setDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [notes, setNotes] = useState("");
  const [bulkMode, setBulkMode] = useState(false);

  // Single mode
  const [variableId, setVariableId] = useState("");
  const [quantity, setQuantity] = useState("");

  // Bulk mode
  const [rows, setRows] = useState<BulkRow[]>([{ variableId: "", quantity: "" }]);

  // Reset on close
  useEffect(() => {
    if (!open) {
      setProjectId("");
      setProductId("");
      setCrewId("");
      setVariableId("");
      setQuantity("");
      setNotes("");
      setDate(format(new Date(), "yyyy-MM-dd"));
      setBulkMode(false);
      setRows([{ variableId: "", quantity: "" }]);
    }
  }, [open]);

  // Cascade: project → products
  useEffect(() => {
    if (projectId) {
      fetchProducts(projectId);
      setProductId("");
      setVariableId("");
    }
  }, [projectId, fetchProducts]);

  // Cascade: product → variables
  useEffect(() => {
    if (projectId && productId) {
      fetchVariables(projectId, productId);
      setVariableId("");
      setRows([{ variableId: "", quantity: "" }]);
    }
  }, [projectId, productId, fetchVariables]);

  function addRow() {
    setRows((prev) => [...prev, { variableId: "", quantity: "" }]);
  }

  function removeRow(index: number) {
    setRows((prev) => prev.filter((_, i) => i !== index));
  }

  function updateRow(index: number, field: keyof BulkRow, value: string) {
    setRows((prev) => prev.map((row, i) => (i === index ? { ...row, [field]: value } : row)));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setIsSubmitting(true);

    let success = false;

    if (bulkMode) {
      const items = rows
        .filter((r) => r.variableId && r.quantity)
        .map((r) => ({
          variableId: r.variableId,
          quantity: Number.parseInt(r.quantity, 10),
        }))
        .filter((r) => !Number.isNaN(r.quantity) && r.quantity > 0);

      if (items.length === 0) {
        toast.error("Ingresa al menos una variable con cantidad válida");
        setIsSubmitting(false);
        return;
      }

      success = await bulkCreateEntries({
        projectId,
        productId,
        crewId,
        workTypeId,
        date,
        items,
        notes: notes || undefined,
      });
    } else {
      const qty = Number.parseInt(quantity, 10);
      if (Number.isNaN(qty) || qty <= 0) {
        toast.error("La cantidad debe ser mayor a 0");
        setIsSubmitting(false);
        return;
      }

      success = await createEntry({
        projectId,
        productId,
        variableId,
        crewId,
        workTypeId,
        date,
        quantity: qty,
        notes: notes || undefined,
      });
    }

    setIsSubmitting(false);
    if (success) {
      onSuccess();
      onOpenChange(false);
    }
  }

  return (
    <Drawer direction="right" open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="h-full w-full max-w-[28rem] ml-auto">
        <DrawerHeader>
          <DrawerTitle className="text-lg font-semibold">Registrar producción</DrawerTitle>
          <DrawerDescription className="text-sm text-gray-500">
            Ingresa los datos de producción del día
          </DrawerDescription>
        </DrawerHeader>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1">
          <div className="px-4 space-y-4 overflow-y-auto hide-scrollbar flex-1">
            {/* Proyecto */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600">Proyecto</Label>
              <Select value={projectId} onValueChange={setProjectId}>
                <SelectTrigger variant="gris">
                  <SelectValue placeholder="Seleccionar proyecto" />
                </SelectTrigger>
                <SelectContent>
                  {projects.filter((p) => p.status === "active").map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Tipología */}
            {projectId && (
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-gray-600">Tipología</Label>
                <Select value={productId} onValueChange={setProductId}>
                  <SelectTrigger variant="gris">
                    <SelectValue placeholder="Seleccionar tipología" />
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

            {/* Cuadrilla */}
            {projectId && (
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

            {/* Fecha */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600">Fecha</Label>
              <Input
                variant="gris"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </div>

            {/* Toggle bulk mode */}
            {productId && variables.length > 0 && (
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant={bulkMode ? "default" : "gris"}
                  size="sm"
                  onClick={() => setBulkMode(!bulkMode)}
                  className="cursor-pointer text-xs"
                >
                  {bulkMode ? "Modo múltiple activo" : "Múltiples variables"}
                </Button>
              </div>
            )}

            {/* Single mode */}
            {productId && !bulkMode && (
              <>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-gray-600">Variable</Label>
                  <Select value={variableId} onValueChange={setVariableId}>
                    <SelectTrigger variant="gris">
                      <SelectValue placeholder="Seleccionar variable" />
                    </SelectTrigger>
                    <SelectContent>
                      {variables.map((v) => (
                        <SelectItem key={v.id} value={v.id}>
                          {v.name} ({v.unit})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-gray-600">Cantidad</Label>
                  <Input
                    variant="gris"
                    type="number"
                    min={1}
                    placeholder="Ej: 50"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    required
                  />
                </div>
              </>
            )}

            {/* Bulk mode */}
            {productId && bulkMode && (
              <div className="space-y-3">
                <Label className="text-xs font-semibold text-gray-600">
                  Variables y cantidades
                </Label>
                {rows.map((row, index) => (
                  <div key={`row-${index}`} className="flex items-center gap-2">
                    <Select
                      value={row.variableId}
                      onValueChange={(v) => updateRow(index, "variableId", v)}
                    >
                      <SelectTrigger variant="gris" className="flex-1">
                        <SelectValue placeholder="Variable" />
                      </SelectTrigger>
                      <SelectContent>
                        {variables.map((v) => (
                          <SelectItem key={v.id} value={v.id}>
                            {v.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Input
                      variant="gris"
                      type="number"
                      min={1}
                      placeholder="Cant."
                      value={row.quantity}
                      onChange={(e) => updateRow(index, "quantity", e.target.value)}
                      className="w-24"
                    />
                    {rows.length > 1 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-8 cursor-pointer"
                        onClick={() => removeRow(index)}
                        title="Quitar fila"
                      >
                        <IconTrash className="size-4 text-gray-400" />
                      </Button>
                    )}
                  </div>
                ))}
                <Button
                  type="button"
                  variant="gris"
                  size="sm"
                  onClick={addRow}
                  className="cursor-pointer"
                >
                  <IconPlus className="size-4" />
                  Agregar variable
                </Button>
              </div>
            )}

            {/* Notas */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600">Notas (opcional)</Label>
              <Input
                variant="gris"
                placeholder="Observaciones..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </div>

          <DrawerFooter>
            <Button type="submit" disabled={isSubmitting} className="w-full cursor-pointer">
              {isSubmitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Guardando...
                </>
              ) : (
                "Guardar"
              )}
            </Button>
          </DrawerFooter>
        </form>
      </DrawerContent>
    </Drawer>
  );
}
