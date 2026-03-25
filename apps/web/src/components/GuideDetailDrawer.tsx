"use client";

import { formatCLP, formatDateShort } from "@/lib/format";
import { buildGuideData, printGuides } from "@/lib/print-guide";
import type { DispatchEntry } from "@premade/types";
import { Button } from "@premade/ui/components/button";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@premade/ui/components/drawer";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@premade/ui/components/table";
import { IconPrinter, IconTruckDelivery } from "@tabler/icons-react";
import { useMemo } from "react";

interface GuideDetailDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  guideNumber: string | null;
  entries: DispatchEntry[];
  variableMap: Record<string, { name: string; code: string; price: number }>;
  productMap: Record<string, string>;
  projectMap?: Record<string, string>;
}

interface GroupedRow {
  variableId: string;
  variableName: string;
  variableCode: string;
  quantity: number;
  price: number;
  subtotal: number;
}

interface ProductGroup {
  productId: string;
  productName: string;
  rows: GroupedRow[];
  total: number;
}

interface ProjectGroup {
  projectId: string;
  projectName: string;
  productGroups: ProductGroup[];
  total: number;
}

export function GuideDetailDrawer({
  open,
  onOpenChange,
  guideNumber,
  entries,
  variableMap,
  productMap,
  projectMap,
}: GuideDetailDrawerProps) {
  const guideEntries = useMemo(
    () => entries.filter((e) => e.guideNumber === guideNumber),
    [entries, guideNumber]
  );

  const date = guideEntries[0]?.date;

  const projectGroups = useMemo(() => {
    // Group entries by projectId → productId → variableId
    const byProject = new Map<string, Map<string, Map<string, { qty: number; price: number }>>>();
    for (const e of guideEntries) {
      if (!byProject.has(e.projectId)) byProject.set(e.projectId, new Map());
      const byProduct = byProject.get(e.projectId)!;
      if (!byProduct.has(e.productId)) byProduct.set(e.productId, new Map());
      const vars = byProduct.get(e.productId)!;
      const prev = vars.get(e.variableId) ?? { qty: 0, price: 0 };
      const varInfo = variableMap[e.variableId];
      prev.qty += e.quantity;
      prev.price = varInfo?.price ?? 0;
      vars.set(e.variableId, prev);
    }

    const result: ProjectGroup[] = [];
    for (const [projectId, byProduct] of byProject) {
      const productGroups: ProductGroup[] = [];
      let projTotal = 0;
      for (const [productId, vars] of byProduct) {
        const rows: GroupedRow[] = [];
        let total = 0;
        for (const [variableId, { qty, price }] of vars) {
          const subtotal = qty * price;
          total += subtotal;
          rows.push({
            variableId,
            variableName: variableMap[variableId]?.name ?? variableId,
            variableCode: variableMap[variableId]?.code ?? "",
            quantity: qty,
            price,
            subtotal,
          });
        }
        projTotal += total;
        productGroups.push({
          productId,
          productName: productMap[productId] ?? productId,
          rows,
          total,
        });
      }
      result.push({
        projectId,
        projectName: projectMap?.[projectId] ?? projectId,
        productGroups,
        total: projTotal,
      });
    }
    return result;
  }, [guideEntries, variableMap, productMap, projectMap]);

  const multiProject = projectGroups.length > 1;
  const grandTotal = projectGroups.reduce((s, g) => s + g.total, 0);
  const totalQty = guideEntries.reduce((s, e) => s + e.quantity, 0);

  return (
    <Drawer direction="right" open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="h-full w-full max-w-[30rem] ml-auto">
        <DrawerHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="rounded-lg bg-gris p-2">
                <IconTruckDelivery className="size-5 text-gray-500" />
              </div>
              <div>
                <DrawerTitle className="text-lg font-medium">Guía {guideNumber}</DrawerTitle>
                <DrawerDescription className="text-sm text-gray-500 font-medium">
                  {date ? formatDateShort(date) : ""} · {totalQty} items
                </DrawerDescription>
              </div>
            </div>
            {guideNumber && projectGroups.length > 0 && (
              <Button
                variant="ghost"
                size="icon"
                className="size-8 cursor-pointer"
                onClick={() => {
                  const data = buildGuideData(
                    guideNumber,
                    entries,
                    variableMap,
                    productMap,
                    projectMap
                  );
                  printGuides([data]);
                }}
              >
                <IconPrinter className="size-4 text-gray-500" />
              </Button>
            )}
          </div>
        </DrawerHeader>

        <div className="px-4 overflow-y-auto hide-scrollbar flex-1">
          {projectGroups.length === 0 && (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <p className="text-sm text-gray-400">Sin despachos para esta guía</p>
            </div>
          )}

          {projectGroups.map((projGroup) => (
            <div key={projGroup.projectId} className="mb-4">
              {/* Show project header when there are multiple projects */}
              {multiProject && (
                <div className="flex items-center justify-between mb-2 pb-1 border-b border-gray-200">
                  <p className="text-sm font-medium text-gray-700">{projGroup.projectName}</p>
                  <span className="text-xs font-medium text-gray-400">
                    {formatCLP(projGroup.total)}
                  </span>
                </div>
              )}
              {projGroup.productGroups.map((group) => (
                <div key={group.productId} className="mb-4">
                  <p className="text-xs font-medium text-gray-500 mb-2">{group.productName}</p>
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-gris rounded-xl">
                        <TableHead className="text-xs">Componente</TableHead>
                        <TableHead className="text-xs text-right">Cant.</TableHead>
                        <TableHead className="text-xs text-right">Precio</TableHead>
                        <TableHead className="text-xs text-right">Subtotal</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {group.rows.map((row) => (
                        <TableRow key={row.variableId} className="hover:bg-gray-100/50">
                          <TableCell className="text-sm font-medium">
                            {row.variableName}
                            {row.variableCode && (
                              <span className="text-gray-400 ml-1.5">{row.variableCode}</span>
                            )}
                          </TableCell>
                          <TableCell className="text-sm font-medium text-right">
                            {row.quantity}
                          </TableCell>
                          <TableCell className="text-sm font-medium text-gray-600 text-right">
                            {formatCLP(row.price)}
                          </TableCell>
                          <TableCell className="text-sm font-medium text-right">
                            {formatCLP(row.subtotal)}
                          </TableCell>
                        </TableRow>
                      ))}
                      <TableRow className="border-t border-gray-200">
                        <TableCell className="text-xs font-medium text-gray-500" colSpan={3}>
                          Subtotal tipología
                        </TableCell>
                        <TableCell className="text-sm font-medium text-right">
                          {formatCLP(group.total)}
                        </TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                </div>
              ))}
            </div>
          ))}

          {projectGroups.length > 0 && (
            <div className="flex items-center justify-between py-3 px-1 border-t border-gray-200 mt-2 mb-4">
              <span className="text-sm font-medium text-gray-500">Total guía</span>
              <span className="text-lg font-medium">{formatCLP(grandTotal)}</span>
            </div>
          )}
        </div>
      </DrawerContent>
    </Drawer>
  );
}
