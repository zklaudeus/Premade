"use client";

import { formatCLP } from "@/lib/format";
import { buildBillingPrintData, printBillingReport } from "@/lib/print-billing";
import type { BillingEntry, BillingItem } from "@premade/types";
import { Badge } from "@premade/ui/components/badge";
import { Button } from "@premade/ui/components/button";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@premade/ui/components/drawer";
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
import { IconPrinter } from "@tabler/icons-react";
import { useMemo } from "react";
import { STATUS_CONFIG } from "../_hooks/usePagosData";

interface PagoDetailDrawerProps {
  entry: BillingEntry | null;
  onClose: () => void;
  projectMap: Record<string, string>;
  crewMap: Record<string, string>;
  workerMap: Record<string, string>;
}

interface ProjectGroup {
  projectId: string;
  projectName: string;
  items: BillingItem[];
  subtotal: number;
}

/** Check if a billing entry's month is incomplete (today < last day of that month) */
function isPartialMonth(entry: BillingEntry): boolean {
  const m = entry.month;
  if (!m) return false;
  const [yStr, mStr] = m.split("-");
  const year = Number(yStr);
  const mon = Number(mStr);
  const lastDay = new Date(year, mon, 0).getDate();
  const today = new Date();
  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  const endStr = `${m}-${String(lastDay).padStart(2, "0")}`;
  return todayStr < endStr;
}

function formatCutoffDate(): string {
  const t = new Date();
  return `${String(t.getDate()).padStart(2, "0")}/${String(t.getMonth() + 1).padStart(2, "0")}/${t.getFullYear()}`;
}

export function PagoDetailDrawer({
  entry,
  onClose,
  projectMap,
  crewMap,
  workerMap,
}: PagoDetailDrawerProps) {
  const groupedByProject = useMemo<ProjectGroup[]>(() => {
    if (!entry) return [];
    const map = new Map<string, ProjectGroup>();
    for (const item of entry.items) {
      const pid = item.projectId ?? entry.projectId ?? "unknown";
      const pname = item.projectName ?? projectMap[pid] ?? pid;
      if (!map.has(pid)) {
        map.set(pid, { projectId: pid, projectName: pname, items: [], subtotal: 0 });
      }
      const group = map.get(pid)!;
      group.items.push(item);
      group.subtotal += item.subtotal;
    }
    return Array.from(map.values());
  }, [entry, projectMap]);

  const hasMultipleProjects = groupedByProject.length > 1;

  return (
    <Drawer direction="right" open={entry !== null} onOpenChange={(open) => !open && onClose()}>
      <DrawerContent className="h-full w-full max-w-[32rem] ml-auto">
        <DrawerHeader className="flex items-center justify-between">
          <DrawerTitle className="text-lg font-medium">
            {entry?.workerId ? "Detalle del trabajador" : "Detalle del informe"}
          </DrawerTitle>
          <Button
            variant="outline"
            size="sm"
            className="cursor-pointer gap-1.5"
            onClick={() => {
              if (!entry) return;
              const data = buildBillingPrintData(entry, crewMap, projectMap);
              printBillingReport(data);
            }}
          >
            <IconPrinter className="size-4" />
            Imprimir
          </Button>
        </DrawerHeader>
        {entry && (
          <div className="px-4 overflow-y-auto hide-scrollbar">
            <div className="grid grid-cols-2 gap-4 mb-6">
              {entry.workerId && (
                <div>
                  <p className="text-xs text-gray-500 font-medium">Trabajador</p>
                  <p className="text-sm font-medium">
                    {entry.workerName ?? workerMap[entry.workerId] ?? entry.workerId}
                  </p>
                </div>
              )}
              <div>
                <p className="text-xs text-gray-500 font-medium">Cuadrilla</p>
                <p className="text-sm font-medium">
                  {entry.crewNames?.length
                    ? entry.crewNames.join(", ")
                    : (crewMap[entry.crewId] ?? entry.crewId)}
                </p>
              </div>
              <div>
                <p className="text-xs text-gray-500 font-medium">Período</p>
                <div className="flex items-center gap-1.5">
                  <p className="text-sm font-medium">{entry.period}</p>
                  {isPartialMonth(entry) && (
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <span className="text-xs cursor-default">⚠️</span>
                        </TooltipTrigger>
                        <TooltipContent>
                          <p className="text-xs">Mes en curso — datos hasta {formatCutoffDate()}</p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  )}
                </div>
              </div>
              <div>
                <p className="text-xs text-gray-500 font-medium">Estado</p>
                <Badge className={STATUS_CONFIG[entry.status]?.className ?? ""}>
                  {STATUS_CONFIG[entry.status]?.label ?? entry.status}
                </Badge>
              </div>
              {!hasMultipleProjects && groupedByProject[0] && (
                <div>
                  <p className="text-xs text-gray-500 font-medium">Proyecto</p>
                  <p className="text-sm font-medium">{groupedByProject[0].projectName}</p>
                </div>
              )}
            </div>

            {groupedByProject.map((group) => (
              <div key={group.projectId} className="mb-6">
                {hasMultipleProjects && (
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-sm font-medium">{group.projectName}</p>
                    <p className="text-sm font-medium text-gray-500">{formatCLP(group.subtotal)}</p>
                  </div>
                )}
                <Table>
                  <TableHeader>
                    <TableRow className="bg-gris rounded-t-2xl">
                      <TableHead>Variable</TableHead>
                      <TableHead>Cantidad</TableHead>
                      <TableHead>m²</TableHead>
                      <TableHead>Tarifa/m²</TableHead>
                      <TableHead className="text-right">Subtotal</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {group.items.map((item, idx) => (
                      <TableRow
                        key={`${item.variableId}-${idx}`}
                        className="bg-white hover:bg-gray-100/50 transition-colors"
                      >
                        <TableCell className="font-medium">
                          {item.variableName}
                          {item.variableCode && (
                            <span className="text-gray-400 ml-1.5">{item.variableCode}</span>
                          )}
                        </TableCell>
                        <TableCell className="font-medium text-gray-600">{item.quantity}</TableCell>
                        <TableCell className="font-medium text-gray-600">
                          {item.m2 ?? "—"}
                        </TableCell>
                        <TableCell className="font-medium text-gray-600">
                          {item.ratePerM2 ? formatCLP(item.ratePerM2) : "—"}
                        </TableCell>
                        <TableCell className="text-right font-medium">
                          {formatCLP(item.subtotal)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ))}

            <div className="flex justify-end mt-4 pt-4 border-t border-gray-200">
              <div className="text-right">
                <p className="text-sm text-gray-500 font-medium">Total</p>
                <p className="text-2xl font-medium">{formatCLP(entry.totalAmount)}</p>
              </div>
            </div>
          </div>
        )}
      </DrawerContent>
    </Drawer>
  );
}
