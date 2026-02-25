"use client";

import { useDispatchStore } from "@/stores/dispatch-store";
import { useProductStore } from "@/stores/product-store";
import { useProjectStore } from "@/stores/project-store";
import { useVariableStore } from "@/stores/variable-store";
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
import { format } from "date-fns";
import { Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

interface DespachoDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function DespachoDrawer({ open, onOpenChange, onSuccess }: DespachoDrawerProps) {
  const { projects } = useProjectStore();
  const { products, fetchProducts } = useProductStore();
  const { variables, fetchVariables } = useVariableStore();
  const { createEntry } = useDispatchStore();

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [projectId, setProjectId] = useState("");
  const [productId, setProductId] = useState("");
  const [variableId, setVariableId] = useState("");
  const [date, setDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [quantity, setQuantity] = useState("");
  const [destination, setDestination] = useState("");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (!open) {
      setProjectId("");
      setProductId("");
      setVariableId("");
      setQuantity("");
      setDestination("");
      setNotes("");
      setDate(format(new Date(), "yyyy-MM-dd"));
    }
  }, [open]);

  useEffect(() => {
    if (projectId) {
      fetchProducts(projectId);
      setProductId("");
      setVariableId("");
    }
  }, [projectId, fetchProducts]);

  useEffect(() => {
    if (projectId && productId) {
      fetchVariables(projectId, productId);
      setVariableId("");
    }
  }, [projectId, productId, fetchVariables]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setIsSubmitting(true);

    const qty = Number.parseInt(quantity, 10);
    if (Number.isNaN(qty) || qty <= 0) {
      toast.error("La cantidad debe ser mayor a 0");
      setIsSubmitting(false);
      return;
    }

    const success = await createEntry({
      projectId,
      productId,
      variableId,
      date,
      quantity: qty,
      destination: destination || undefined,
      notes: notes || undefined,
    });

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
          <DrawerTitle className="text-lg font-semibold">Registrar despacho</DrawerTitle>
          <DrawerDescription className="text-sm text-gray-500">
            Ingresa los datos del despacho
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

            {/* Variable */}
            {productId && (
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

            {/* Cantidad */}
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

            {/* Destino */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600">Destino (opcional)</Label>
              <Input
                variant="gris"
                placeholder="Ej: Obra Valparaíso"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
              />
            </div>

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
