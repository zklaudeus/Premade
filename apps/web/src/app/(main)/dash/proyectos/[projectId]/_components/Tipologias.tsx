"use client";

import { DeleteConfirmDialog } from "@/components/DeleteConfirmDialog";
import { formatCLP } from "@/lib/format";
import type { Product, Variable } from "@premade/types";
import { Button } from "@premade/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@premade/ui/components/dropdown-menu";
import { Skeleton } from "@premade/ui/components/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@premade/ui/components/table";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@premade/ui/components/tooltip";
import { IconBox, IconChevronDown, IconDots } from "@tabler/icons-react";
import { Fragment, useMemo, useState } from "react";
import { ProductoDrawer } from "./ProductoDrawer";

interface TipologiasProps {
  expanded?: boolean;
  projectId: string;
  products: Product[];
  productsLoading: boolean;
  varsByProduct: Map<string, Variable[]>;
  prodByVariable: Map<string, number>;
  dispByVariable: Map<string, number>;
  purchaseOrderPrice?: number;
  onToggleStatus: (p: Product) => Promise<void>;
  onDeleteProduct: (p: Product) => Promise<void>;
  onDuplicateProduct: (p: Product) => Promise<void>;
  onDrawerClose: () => void;
  onUpdateProductVariables: (productId: string, variables: Variable[]) => void;
}

export function Tipologias({
  expanded,
  projectId,
  products,
  productsLoading,
  varsByProduct,
  prodByVariable,
  dispByVariable,
  purchaseOrderPrice,
  onToggleStatus,
  onDeleteProduct,
  onDuplicateProduct,
  onDrawerClose,
  onUpdateProductVariables,
}: TipologiasProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [expandedProducts, setExpandedProducts] = useState<Set<string>>(new Set());
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [deleteSubmitting, setDeleteSubmitting] = useState(false);

  // Calculate how many complete tipologías have been fabricated per product (only components, not materials)
  const fabricatedByProduct = useMemo(() => {
    const result = new Map<string, number>();
    for (const product of products) {
      const pVars = (varsByProduct.get(product.id) ?? []).filter((v) => v.kind !== "material");
      if (pVars.length === 0) {
        result.set(product.id, 0);
        continue;
      }
      let minUnits = Number.POSITIVE_INFINITY;
      for (const v of pVars) {
        const produced = prodByVariable.get(v.id) ?? 0;
        const unitsComplete = v.requiredPerUnit > 0 ? Math.floor(produced / v.requiredPerUnit) : 0;
        minUnits = Math.min(minUnits, unitsComplete);
      }
      result.set(product.id, minUnits === Number.POSITIVE_INFINITY ? 0 : minUnits);
    }
    return result;
  }, [products, varsByProduct, prodByVariable]);

  // Precio total por tipología:
  // Componente: precio unidad × requerimiento
  // Materialidad: precio unidad × requerimiento
  // Tipología: suma(componentes) + suma(materialidad) → × cantidad tipología
  const priceByProduct = useMemo(() => {
    const result = new Map<string, number>();
    for (const product of products) {
      const pVars = varsByProduct.get(product.id) ?? [];
      let unitTotal = 0;
      for (const v of pVars) {
        unitTotal += (v.price ?? 0) * v.requiredPerUnit;
      }
      // Precio total tipología = precio unitario × cantidad
      result.set(product.id, unitTotal * product.quantity);
    }
    return result;
  }, [products, varsByProduct]);

  // Precio total proyecto: suma de precios totales de todas las tipologías
  const totalProjectPrice = useMemo(() => {
    let total = 0;
    for (const product of products) {
      total += priceByProduct.get(product.id) ?? 0;
    }
    return total;
  }, [products, priceByProduct]);

  const priceMatchesOC =
    purchaseOrderPrice != null && purchaseOrderPrice > 0
      ? totalProjectPrice === purchaseOrderPrice
      : null;

  function toggleExpand(id: string) {
    setExpandedProducts((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function handleCreate() {
    setEditingProduct(null);
    setDrawerOpen(true);
  }

  function handleEdit(p: Product) {
    setEditingProduct(p);
    setDrawerOpen(true);
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleteSubmitting(true);
    await onDeleteProduct(deleteTarget);
    setDeleteSubmitting(false);
    setDeleteTarget(null);
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold">Tipologías edificación</h2>
        <Button onClick={handleCreate} className="cursor-pointer">
          + Crear tipología
        </Button>
      </div>

      {productsLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={`ps-${i}`} className="h-12 w-full" />
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="rounded-full bg-gris p-4 mb-4">
            <IconBox className="size-8 text-gray-400" />
          </div>
          <h3 className="text-lg font-medium mb-1">Sin tipologías</h3>
          <p className="text-sm text-gray-500 mb-6 max-w-[20rem]">
            Agrega tipologías de edificación para definir sus componentes y requisitos
          </p>
          <Button onClick={handleCreate} className="cursor-pointer">
            Crear tipología
          </Button>
        </div>
      ) : (
        <div className="rounded-2xl bg-white border border-gray-200/50 shadow-sm overflow-hidden">
          <Table className={`table-fixed ${expanded ? "text-sm" : "text-xs"}`}>
            <TableHeader>
              <TableRow className="bg-gris">
                <TableHead className="w-8" />
                <TableHead className={`w-[35%] ${expanded ? "text-sm" : "text-xs"}`}>
                  Tipología
                </TableHead>
                <TableHead className={`w-[20%] ${expanded ? "text-sm" : "text-xs"}`}>
                  Código
                </TableHead>
                <TableHead className={`w-[15%] ${expanded ? "text-sm" : "text-xs"}`}>
                  Cantidad
                </TableHead>
                {expanded && (
                  <TableHead className="w-[15%] text-right text-sm">Precio total</TableHead>
                )}
                <TableHead
                  className={`${expanded ? "w-[15%]" : "w-[20%]"} text-right ${expanded ? "text-sm" : "text-xs"}`}
                >
                  Acciones
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {products.map((product) => {
                const isExpanded = expandedProducts.has(product.id);
                const pVars = varsByProduct.get(product.id) ?? [];
                return (
                  <Fragment key={product.id}>
                    <TableRow
                      className="bg-white hover:bg-gray-100/50 cursor-pointer transition-colors group"
                      onClick={() => toggleExpand(product.id)}
                    >
                      <TableCell className="w-6 px-2">
                        <IconChevronDown
                          className={`size-4 text-gray-400 transition-transform ${isExpanded ? "rotate-180" : ""}`}
                        />
                      </TableCell>
                      <TableCell className="font-medium truncate">{product.name}</TableCell>
                      <TableCell className="font-medium text-gray-600 truncate">
                        {product.code}
                      </TableCell>
                      <TableCell className="font-medium">
                        <span className="text-gray-900">
                          {fabricatedByProduct.get(product.id) ?? 0}
                        </span>
                        <span className="text-gray-400"> / </span>
                        <span className="text-gray-500">{product.quantity}</span>
                      </TableCell>
                      {expanded && (
                        <TableCell className="font-medium text-right text-gray-600">
                          {formatCLP(priceByProduct.get(product.id) ?? 0)}
                        </TableCell>
                      )}
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="size-7 cursor-pointer transition-opacity"
                              aria-label="Acciones"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <IconDots className="size-4 text-gray-400" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem
                              className="cursor-pointer"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleEdit(product);
                              }}
                            >
                              Editar
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              className="cursor-pointer"
                              onClick={(e) => {
                                e.stopPropagation();
                                onDuplicateProduct(product);
                              }}
                            >
                              Duplicar
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              className="cursor-pointer"
                              onClick={(e) => {
                                e.stopPropagation();
                                onToggleStatus(product);
                              }}
                            >
                              {product.status === "active" ? "Marcar completado" : "Reactivar"}
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              className="cursor-pointer text-red-600 focus:text-red-600"
                              onClick={(e) => {
                                e.stopPropagation();
                                setDeleteTarget(product);
                              }}
                            >
                              Eliminar
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                    {isExpanded && (
                      <TableRow className="hover:bg-transparent">
                        <TableCell
                          colSpan={expanded ? 6 : 5}
                          className="p-0 border-b border-gray-100"
                        >
                          {pVars.length === 0 ? (
                            <div className="px-14 py-4 text-xs text-gray-400 font-medium">
                              Sin componentes
                            </div>
                          ) : (
                            <div className="pl-8 pr-4 py-3 bg-gray-50/50 overflow-x-auto">
                              <table
                                className={`w-full min-w-[320px] ${expanded ? "text-xs" : "text-[10px]"}`}
                              >
                                {(() => {
                                  const components = pVars.filter((v) => v.kind !== "material");
                                  const materials = pVars.filter((v) => v.kind === "material");
                                  const headerCls = `${expanded ? "text-[11px]" : "text-[9px]"} font-medium text-gray-400 border-b border-gray-100`;

                                  const renderRow = (v: Variable) => {
                                    const fabricated = prodByVariable.get(v.id) ?? 0;
                                    const dispatched = dispByVariable.get(v.id) ?? 0;
                                    const required = v.requiredPerUnit * product.quantity;
                                    const pct =
                                      required > 0
                                        ? Math.min(100, Math.round((fabricated / required) * 100))
                                        : 0;
                                    return (
                                      <tr key={v.id} className="border-t border-gray-50">
                                        <td className="py-1.5 pr-3 font-medium text-gray-600 truncate">
                                          {v.name}
                                        </td>
                                        <td className="py-1.5 pr-3 font-medium text-gray-400 truncate">
                                          {v.code}
                                        </td>
                                        <td className="py-1.5 pr-3 font-medium text-right text-gray-500">
                                          {v.requiredPerUnit}
                                        </td>
                                        <td className="py-1.5 pr-3 font-medium text-right text-gray-600">
                                          {fabricated}
                                        </td>
                                        <td className="py-1.5 pr-3 font-medium text-right text-gray-400">
                                          {required}
                                        </td>
                                        <td className="py-1.5 pr-3 font-medium text-right">
                                          <span
                                            className={
                                              pct >= 100
                                                ? "text-green-700"
                                                : pct >= 50
                                                  ? "text-amber-600"
                                                  : "text-gray-600"
                                            }
                                          >
                                            {pct}%
                                          </span>
                                        </td>
                                        <td className="py-1.5 pr-3 font-medium text-right">
                                          <span className="text-gray-600">{dispatched}</span>
                                          <span className="text-gray-400"> / </span>
                                          <span className="text-gray-500">{fabricated}</span>
                                        </td>
                                        <td className="py-1.5 font-medium text-right text-gray-600">
                                          {formatCLP((v.price ?? 0) * v.requiredPerUnit)}
                                        </td>
                                      </tr>
                                    );
                                  };

                                  return (
                                    <>
                                      {components.length > 0 && (
                                        <>
                                          <thead>
                                            <tr className={headerCls}>
                                              <th className="text-left pb-2 pr-3">Componente</th>
                                              <th className="text-left pb-2 pr-3">Código</th>
                                              <th className="text-right pb-2 pr-3">Req</th>
                                              <th className="text-right pb-2 pr-3">Fab.</th>
                                              <th className="text-right pb-2 pr-3">Total</th>
                                              <th className="text-right pb-2 pr-3">%</th>
                                              <th className="text-right pb-2 pr-3">Desp.</th>
                                              <th className="text-right pb-2">Precio total</th>
                                            </tr>
                                          </thead>
                                          <tbody>{components.map(renderRow)}</tbody>
                                        </>
                                      )}
                                      {materials.length > 0 && (
                                        <>
                                          <thead>
                                            <tr className={headerCls}>
                                              <th
                                                className={`text-left pb-2 pr-3 ${components.length > 0 ? "pt-4" : ""}`}
                                              >
                                                Materiales
                                              </th>
                                              <th
                                                className={`text-left pb-2 pr-3 ${components.length > 0 ? "pt-4" : ""}`}
                                              >
                                                Código
                                              </th>
                                              <th
                                                className={`text-right pb-2 pr-3 ${components.length > 0 ? "pt-4" : ""}`}
                                              >
                                                Req
                                              </th>
                                              <th
                                                className={`text-right pb-2 pr-3 ${components.length > 0 ? "pt-4" : ""}`}
                                              >
                                                Fab.
                                              </th>
                                              <th
                                                className={`text-right pb-2 pr-3 ${components.length > 0 ? "pt-4" : ""}`}
                                              >
                                                Total
                                              </th>
                                              <th
                                                className={`text-right pb-2 pr-3 ${components.length > 0 ? "pt-4" : ""}`}
                                              >
                                                %
                                              </th>
                                              <th
                                                className={`text-right pb-2 pr-3 ${components.length > 0 ? "pt-4" : ""}`}
                                              >
                                                Despachos
                                              </th>
                                              <th
                                                className={`text-right pb-2 ${components.length > 0 ? "pt-4" : ""}`}
                                              >
                                                Precio total
                                              </th>
                                            </tr>
                                          </thead>
                                          <tbody>{materials.map(renderRow)}</tbody>
                                        </>
                                      )}
                                    </>
                                  );
                                })()}
                              </table>
                            </div>
                          )}
                        </TableCell>
                      </TableRow>
                    )}
                  </Fragment>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {expanded && products.length > 0 && !productsLoading && (
        <div className="flex items-center gap-1.5 text-xs text-gray-500 font-medium">
          <span>Precio total proyecto: {formatCLP(totalProjectPrice)}</span>
          {priceMatchesOC !== null && (
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <span className="cursor-default">{priceMatchesOC ? "✅" : "⚠️"}</span>
                </TooltipTrigger>
                <TooltipContent>
                  {priceMatchesOC
                    ? `Coincide con Precio OC (${formatCLP(purchaseOrderPrice!)})`
                    : `No coincide con Precio OC (${formatCLP(purchaseOrderPrice!)})`}
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )}
        </div>
      )}

      <ProductoDrawer
        open={drawerOpen}
        onOpenChange={(open) => {
          setDrawerOpen(open);
          if (!open) onDrawerClose();
        }}
        product={editingProduct}
        projectId={projectId}
        onSaved={onDrawerClose}
        onUpdateProductVariables={onUpdateProductVariables}
      />

      <DeleteConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Eliminar tipología"
        description={`¿Eliminar ${deleteTarget?.name}? Se borrarán todos sus componentes. Esta acción no se puede deshacer.`}
        onConfirm={handleDelete}
        isSubmitting={deleteSubmitting}
      />
    </div>
  );
}
