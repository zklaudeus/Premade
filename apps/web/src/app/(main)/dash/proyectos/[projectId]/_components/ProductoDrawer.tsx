"use client";

import { useEffect, useState } from "react";
import { useProductStore } from "@/stores/product-store";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@premade/ui/components/drawer";
import { Button } from "@premade/ui/components/button";
import { Input } from "@premade/ui/components/input";
import { Label } from "@premade/ui/components/label";
import type { Product } from "@premade/types";
import { Loader2 } from "lucide-react";

interface ProductoDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  product: Product | null;
  projectId: string;
}

export function ProductoDrawer({
  open,
  onOpenChange,
  product,
  projectId,
}: ProductoDrawerProps) {
  const { createProduct, updateProduct } = useProductStore();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [quantity, setQuantity] = useState("");

  const isEditing = product !== null;

  useEffect(() => {
    if (product) {
      setName(product.name);
      setCode(product.code);
      setQuantity(String(product.quantity));
    } else {
      setName("");
      setCode("");
      setQuantity("");
    }
  }, [product, open]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setIsSubmitting(true);

    const qty = Number.parseInt(quantity, 10);
    if (Number.isNaN(qty) || qty <= 0) {
      setIsSubmitting(false);
      return;
    }

    let success = false;

    if (isEditing) {
      success = await updateProduct({
        projectId,
        productId: product.id,
        name,
        code,
        quantity: qty,
      });
    } else {
      success = await createProduct({
        projectId,
        name,
        code,
        quantity: qty,
      });
    }

    setIsSubmitting(false);
    if (success) {
      onOpenChange(false);
    }
  }

  return (
    <Drawer direction="right" open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="h-full w-full max-w-[28rem] ml-auto">
        <DrawerHeader>
          <DrawerTitle className="text-lg font-semibold">
            {isEditing ? "Editar producto" : "Crear producto"}
          </DrawerTitle>
          <DrawerDescription className="text-sm text-gray-500">
            {isEditing
              ? "Modifica los datos del producto"
              : "Ingresa los datos del nuevo modelo de casa"}
          </DrawerDescription>
        </DrawerHeader>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1">
          <div className="px-4 space-y-4 overflow-y-auto hide-scrollbar flex-1">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600">
                Nombre del producto
              </Label>
              <Input
                variant="gris"
                placeholder="Ej: Modelo A — 60m²"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600">
                Código
              </Label>
              <Input
                variant="gris"
                placeholder="Ej: MOD-A"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600">
                Cantidad (unidades del proyecto)
              </Label>
              <Input
                variant="gris"
                type="number"
                placeholder="Ej: 25"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                min="1"
                required
              />
            </div>
          </div>

          <DrawerFooter>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="w-full cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" /> Guardando...
                </>
              ) : isEditing ? (
                "Guardar cambios"
              ) : (
                "Crear producto"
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
